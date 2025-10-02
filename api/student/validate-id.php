<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    exit(0);
}

session_start();

// Load vision configuration
require_once '../config/vision-config.php';

// Temporary bypass for testing (guarded if constant is defined)
if (defined('BYPASS_VALIDATION_FOR_TESTING') && BYPASS_VALIDATION_FOR_TESTING) {
    echo json_encode([
        'success' => true,
        'status' => 'valid',
        'confidence' => 0.9,
        'ai' => [
            'id_type_detected' => 'BYPASS',
            'type_match' => true,
            'name_detected' => null,
            'name_match' => true,
            'reason' => 'Validation bypassed for testing'
        ]
    ]);
    exit;
}

try {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        http_response_code(405);
        echo json_encode(['success' => false, 'message' => 'Method not allowed']);
        exit;
    }

    if (!isset($_SESSION['user_id'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => 'Unauthorized']);
        exit;
    }

    $docTypeId = isset($_POST['doc_type_id']) ? (int)$_POST['doc_type_id'] : null;
    $docTypeName = isset($_POST['doc_type_name']) ? trim($_POST['doc_type_name']) : '';
    $expectedParentName = isset($_POST['expected_parent_name']) ? trim($_POST['expected_parent_name']) : '';

    if (!$docTypeId || !isset($_FILES['file'])) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Missing document type or file']);
        exit;
    }

    $file = $_FILES['file'] ?? null;
    if (!$file || $file['error'] !== UPLOAD_ERR_OK) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid file upload']);
        exit;
    }

    // Basic MIME/type/size checks (server-side mirror)
    $allowed = ['image/jpeg','image/jpg','image/png','application/pdf','image/pjpeg','image/jfif'];
    if (!in_array($file['type'], $allowed, true)) {
        echo json_encode(['success' => true, 'status' => 'invalid', 'confidence' => 0.9]);
        exit;
    }
    if ($file['size'] > 5 * 1024 * 1024) {
        echo json_encode(['success' => true, 'status' => 'invalid', 'confidence' => 0.95]);
        exit;
    }

    // Track which engines ran for easier diagnostics
    $attempts = ['vision'=>false,'vision_error'=>null,'ocr'=>false,'ocr_error'=>null];

    // Prefer Google Vision OCR if available
    if (GOOGLE_VISION_ENABLED && in_array($file['type'], ['image/jpeg','image/jpg','image/png','application/pdf'], true)) {
        try {
            $attempts['vision'] = true;
            $imageBytes = file_get_contents($file['tmp_name']);
            $imageB64 = base64_encode($imageBytes);
            $endpoint = GOOGLE_VISION_ENDPOINT . '?key=' . urlencode(GOOGLE_VISION_API_KEY);
            $payload = [
                'requests' => [[
                    'image' => [ 'content' => $imageB64 ],
                    'features' => [[ 'type' => 'TEXT_DETECTION' ]]
                ]]
            ];
            $ch = curl_init($endpoint);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/json']);
            curl_setopt($ch, CURLOPT_POST, true);
            curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
            $resp = curl_exec($ch);
            if ($resp === false) throw new Exception('Vision request failed: ' . curl_error($ch));
            $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if ($code >= 200 && $code < 300) {
                $jr = json_decode($resp, true);
                $parsed = $jr['responses'][0]['fullTextAnnotation']['text']
                    ?? ($jr['responses'][0]['textAnnotations'][0]['description'] ?? '');
                $textU = strtoupper($parsed ?? '');
                $expectedU = strtoupper($docTypeName);

                // PH ID type keyword buckets
                $kw = [
                    'DRIVER' => ['DRIVER', 'LICENSE', 'LTO'],
                    'PASSPORT' => ['PASSPORT', 'REPUBLIC OF THE PHILIPPINES'],
                    'NATIONAL' => ['PHILID', 'PHILSYS', 'NATIONAL ID', 'PAMBANSANG PAGKAKAKILANLAN', 'PHILIPPINE IDENTIFICATION', 'PHILIPPINE IDENTIFICATION CARD', 'REPUBLIKA NG PILIPINAS', 'REPUBLICA NG PILIPINAS', 'PHILIPPINE IDENTIFICATION SYSTEM', 'PID', 'PSN'],
                    'VOTER' => ['COMELEC', 'VOTER'],
                    'UMID' => ['UMID', 'SSS'],
                    'PHILHEALTH' => ['PHILHEALTH'],
                    'POSTAL' => ['POSTAL'],
                    'TIN' => ['TIN', 'BUREAU OF INTERNAL REVENUE', 'BIR'],
                    'PRC' => ['PRC'],
                    'SENIOR' => ['SENIOR CITIZEN'],
                    'OWWA' => ['OWWA'],
                    'PWD' => ['PWD'],
                    'NBI' => ['NBI'],
                    'POLICE' => ['POLICE CLEARANCE'],
                    'BARANGAY' => ['BARANGAY ID']
                ];
                $bucket = null;
                foreach ($kw as $b => $arr) {
                    if (strpos($expectedU, $b) !== false) { $bucket = $b; break; }
                }
                if (!$bucket) {
                    if (strpos($expectedU, 'DRIVER') !== false || strpos($expectedU, 'LICENSE') !== false) $bucket = 'DRIVER';
                    elseif (strpos($expectedU, 'PASSPORT') !== false) $bucket = 'PASSPORT';
                    elseif (strpos($expectedU, 'NATIONAL') !== false || strpos($expectedU, 'PHIL') !== false) $bucket = 'NATIONAL';
                    elseif (strpos($expectedU, 'VOTER') !== false || strpos($expectedU, 'COMELEC') !== false) $bucket = 'VOTER';
                }
                $typeMatch = null;
                if ($bucket && isset($kw[$bucket])) {
                    $typeMatch = false;
                    foreach ($kw[$bucket] as $k) { if (strpos($textU, $k) !== false) { $typeMatch = true; break; } }
                    // Extra signal for PH National ID: 4-4-4-4 digit pattern
                    if ($bucket === 'NATIONAL' && !$typeMatch) {
                        if (preg_match('/\b\d{4}-\d{4}-\d{4}-\d{4}\b/', $textU)) { $typeMatch = true; }
                    }
                }

                // Name matching (parent/guardian) - Improved logic
                $nameMatch = null; $detectedName = null;
                if (!empty($expectedParentName)) {
                    $expU = strtoupper($expectedParentName);
                    $parts = preg_split('/\s+/', $expU);
                    $last = end($parts);
                    $first = reset($parts);
                    
                    // Check for direct match first
                    $directMatch = strpos($textU, $expU) !== false;
                    
                    // Check for last name + first name match
                    $hasLast = $last ? (strpos($textU, $last) !== false) : false;
                    $hasFirst = $first ? (strpos($textU, $first) !== false) : false;
                    $lastFirstMatch = $hasLast && $hasFirst;
                    
                    // Check for comma-separated format (LAST, FIRST MIDDLE)
                    $commaFormat = false;
                    if ($last && $first) {
                        $commaPattern = $last . '\s*,\s*' . $first;
                        $commaFormat = preg_match('/' . preg_quote($commaPattern, '/') . '/i', $textU);
                    }
                    
                    // More flexible matching - check if at least 2 name parts are found
                    $namePartsFound = 0;
                    foreach ($parts as $part) {
                        if (strpos($textU, $part) !== false) {
                            $namePartsFound++;
                        }
                    }
                    $flexibleMatch = $namePartsFound >= 2;
                    
                    $nameMatch = $directMatch || $lastFirstMatch || $commaFormat || $flexibleMatch;
                }

                // Hybrid acceptance: if OCR is uncertain but basic checks pass, accept with lower confidence
                $basicOk = in_array(($file['type'] ?? ''), ['image/jpeg','image/jpg','image/png','application/pdf','image/pjpeg','image/jfif'], true);
                $isTypeOk = ($typeMatch === true) || $basicOk;
                // Name must be provided and match
                $isNameOk = !empty($expectedParentName) ? ($nameMatch === true || (isset($flexibleMatch) && $flexibleMatch === true)) : false;
                
                // Debug logging
                if (VISION_DEBUG_MODE) {
                    error_log("ID Validation Debug - Expected Name: $expectedParentName");
                    error_log("ID Validation Debug - OCR Text: " . substr($textU, 0, 200) . "...");
                    error_log("ID Validation Debug - Type Match: " . ($typeMatch ? 'true' : 'false'));
                    error_log("ID Validation Debug - Name Match: " . ($nameMatch ? 'true' : 'false'));
                }
                
                echo json_encode([
                    'success' => true,
                    'status' => ($isTypeOk && $isNameOk) ? 'valid' : 'invalid',
                    'confidence' => ($typeMatch && $nameMatch) ? 0.85 : 0.7,
                    'ai' => [
                        'id_type_detected' => $bucket,
                        'type_match' => $typeMatch,
                        'name_detected' => $detectedName,
                        'name_match' => $nameMatch || (isset($flexibleMatch) && $flexibleMatch === true),
                        'reason' => ($typeMatch && $nameMatch) ? 'Google Vision OCR validation' : 'OCR + basic checks',
                        'debug_text' => VISION_DEBUG_MODE ? substr($textU, 0, 200) : null
                    ]
                ]);
                exit;
            }
            // Non-2xx response
            $attempts['vision_error'] = 'HTTP '.$code.' body: '.substr((string)$resp,0,200);
        } catch (Throwable $e) {
            error_log('Vision validation error: ' . $e->getMessage());
            $attempts['vision_error'] = $e->getMessage();
            // Fall through to next option
        }
    }

    // Tesseract OCR (local, open-source)
    if (defined('TESSERACT_ENABLED') && TESSERACT_ENABLED && in_array($file['type'], ['image/jpeg','image/jpg','image/png','image/pjpeg','image/jfif'], true)) {
        try {
            $tmpImg = $file['tmp_name'];
            if (!function_exists('proc_open')) {
                throw new Exception('PHP proc_open is disabled; enable it in php.ini to use Tesseract');
            }
            $binRaw = defined('TESSERACT_BIN') ? TESSERACT_BIN : 'tesseract';
            // If the binary path contains spaces (e.g., Program Files), wrap it in quotes
            $bin = preg_match('/\s/', $binRaw) ? '"' . $binRaw . '"' : $binRaw;
            $cmd = $bin . ' ' . escapeshellarg($tmpImg) . ' stdout -l ' . escapeshellarg(defined('TESSERACT_LANG') ? TESSERACT_LANG : 'eng');
            $desc = [1=>['pipe','w'], 2=>['pipe','w']];
            $proc = @proc_open($cmd, $desc, $pipes);
            if (is_resource($proc)) {
                $parsed = stream_get_contents($pipes[1]);
                $stderr = stream_get_contents($pipes[2]);
                fclose($pipes[1]); fclose($pipes[2]);
                $exit = proc_close($proc);
                if ($exit !== 0) throw new Exception('Tesseract exit '.$exit.': '.$stderr);

                $textU = strtoupper($parsed ?? '');
                $expectedU = strtoupper($docTypeName);
                $kw = [
                    'DRIVER' => ['DRIVER','LICENSE','LTO'],
                    'PASSPORT' => ['PASSPORT','REPUBLIC OF THE PHILIPPINES'],
                    'NATIONAL' => ['PHILID','PHILSYS','NATIONAL ID','PAMBANSANG PAGKAKAKILANLAN','PHILIPPINE IDENTIFICATION','PHILIPPINE IDENTIFICATION CARD','REPUBLIKA NG PILIPINAS','REPUBLICA NG PILIPINAS','PHILIPPINE IDENTIFICATION SYSTEM','PID','PSN'],
                    'VOTER' => ['COMELEC','VOTER'],
                    'UMID' => ['UMID','SSS'],
                    'PHILHEALTH' => ['PHILHEALTH'],
                    'POSTAL' => ['POSTAL'],
                    'TIN' => ['TIN','BUREAU OF INTERNAL REVENUE','BIR'],
                    'PRC' => ['PRC'],
                    'SENIOR' => ['SENIOR CITIZEN'],
                    'OWWA' => ['OWWA'],
                    'PWD' => ['PWD'],
                    'NBI' => ['NBI'],
                    'POLICE' => ['POLICE CLEARANCE'],
                    'BARANGAY' => ['BARANGAY ID']
                ];
                $bucket = null; foreach ($kw as $b=>$arr){ if (strpos($expectedU,$b)!==false){ $bucket=$b; break; } }
                if(!$bucket){ if(strpos($expectedU,'DRIVER')!==false||strpos($expectedU,'LICENSE')!==false)$bucket='DRIVER'; elseif(strpos($expectedU,'PASSPORT')!==false)$bucket='PASSPORT'; elseif(strpos($expectedU,'NATIONAL')!==false||strpos($expectedU,'PHIL')!==false)$bucket='NATIONAL'; elseif(strpos($expectedU,'VOTER')!==false||strpos($expectedU,'COMELEC')!==false)$bucket='VOTER'; }
                $typeMatch = null; if($bucket&&isset($kw[$bucket])){ $typeMatch=false; foreach($kw[$bucket] as $k){ if(strpos($textU,$k)!==false){ $typeMatch=true; break; } } if($bucket==='NATIONAL'&&!$typeMatch){ if(preg_match('/\b\d{4}-\d{4}-\d{4}-\d{4}\b/',$textU)) $typeMatch=true; } }

                $nameMatch = null; $detectedName = null; if(!empty($expectedParentName)){ $expU=strtoupper($expectedParentName); $parts=preg_split('/\s+/',$expU); $last=end($parts); $first=reset($parts); $direct=strpos($textU,$expU)!==false; $hasLast=$last?strpos($textU,$last)!==false:false; $hasFirst=$first?strpos($textU,$first)!==false:false; $lastFirst=$hasLast&&$hasFirst; $comma=($last&&$first)?(preg_match('/'.preg_quote($last,'/').'\s*,\s*'.preg_quote($first,'/').'/i',$textU)===1):false; $found=0; foreach($parts as $p){ if(strpos($textU,$p)!==false) $found++; } $flex=$found>=2; $nameMatch=$direct||$lastFirst||$comma||$flex; }

                $basicOk = in_array(($file['type'] ?? ''), ['image/jpeg','image/jpg','image/png','application/pdf','image/pjpeg','image/jfif'], true);
                $isTypeOk = ($typeMatch === true) || $basicOk;
                // Name must be provided and match
                $isNameOk = !empty($expectedParentName) ? $nameMatch : false;
                echo json_encode(['success'=>true,'status'=>($isTypeOk&&$isNameOk)?'valid':'invalid','confidence'=>($typeMatch&&$nameMatch)?0.82:0.7,'ai'=>['id_type_detected'=>$bucket,'type_match'=>$typeMatch,'name_detected'=>$detectedName,'name_match'=>$nameMatch,'reason'=>($typeMatch&&$nameMatch)?'Tesseract OCR validation':'OCR + basic checks','debug_text'=>VISION_DEBUG_MODE?substr($textU,0,200):null,'engine'=>'tesseract']]);
                exit;
            }
            // proc_open returned false
            throw new Exception('proc_open failed to start Tesseract process');
        } catch (Throwable $e) {
            error_log('Tesseract error: '.$e->getMessage());
            // Surface this failure in attempts so the client can diagnose why it fell back
            $attempts['ocr'] = true;
            $attempts['ocr_error'] = 'tesseract: '.$e->getMessage();
        }
    }

    // Free OCR API: OCR.Space (https://ocr.space/ocrapi)
    if (OCR_SPACE_ENABLED && in_array($file['type'], ['image/jpeg','image/jpg','image/png','application/pdf'], true)) {
        try {
            $attempts['ocr'] = true;
            $endpoint = OCR_SPACE_ENDPOINT;
            $boundary = '----CSDLFormBoundary' . bin2hex(random_bytes(8));
            $body = '';
            $fields = [
                'apikey' => OCR_SPACE_API_KEY,
                'language' => 'eng',
                'isOverlayRequired' => 'false',
                'scale' => 'true',
                'OCREngine' => 2
            ];
            foreach ($fields as $k => $v) {
                $body .= "--$boundary\r\n";
                $body .= "Content-Disposition: form-data; name=\"$k\"\r\n\r\n" . $v . "\r\n";
            }
            $fileContents = file_get_contents($file['tmp_name']);
            $filename = $file['name'] ?: 'document.jpg';
            $body .= "--$boundary\r\n";
            $body .= "Content-Disposition: form-data; name=\"file\"; filename=\"" . addslashes($filename) . "\"\r\n";
            $body .= "Content-Type: " . $file['type'] . "\r\n\r\n";
            $body .= $fileContents . "\r\n";
            $body .= "--$boundary--\r\n";

            $ch = curl_init($endpoint);
            curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch, CURLOPT_POST, true);
            curl_setopt($ch, CURLOPT_HTTPHEADER, [
                'Content-Type: multipart/form-data; boundary=' . $boundary
            ]);
            curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
            $resp = curl_exec($ch);
            if ($resp === false) throw new Exception('OCR.Space request failed: ' . curl_error($ch));
            $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if ($code >= 200 && $code < 300) {
                $jr = json_decode($resp, true);
                $parsed = '';
                if (!empty($jr['ParsedResults'][0]['ParsedText'])) {
                    $parsed = $jr['ParsedResults'][0]['ParsedText'];
                }
                $textU = strtoupper($parsed);
                $expectedU = strtoupper($docTypeName);

                // Type keyword map for PH IDs
                $kw = [
                    'DRIVER' => ['DRIVER', 'LICENSE', 'LTO'],
                    'PASSPORT' => ['PASSPORT', 'REPUBLIC OF THE PHILIPPINES'],
                    'NATIONAL' => ['PHILID', 'PHILSYS', 'NATIONAL ID', 'PAMBANSANG PAGKAKAKILANLAN', 'PHILIPPINE IDENTIFICATION', 'PHILIPPINE IDENTIFICATION CARD', 'REPUBLIKA NG PILIPINAS', 'REPUBLICA NG PILIPINAS', 'PHILIPPINE IDENTIFICATION SYSTEM', 'PID', 'PSN'],
                    'VOTER' => ['COMELEC', 'VOTER'],
                    'UMID' => ['UMID', 'SSS'],
                    'PHILHEALTH' => ['PHILHEALTH'],
                    'POSTAL' => ['POSTAL'],
                    'TIN' => ['TIN', 'BUREAU OF INTERNAL REVENUE', 'BIR'],
                    'PRC' => ['PRC'],
                    'SENIOR' => ['SENIOR CITIZEN'],
                    'OWWA' => ['OWWA'],
                    'PWD' => ['PWD'],
                    'NBI' => ['NBI'],
                    'POLICE' => ['POLICE CLEARANCE'],
                    'BARANGAY' => ['BARANGAY ID']
                ];

                // Find expected bucket from name
                $bucket = null;
                foreach ($kw as $b => $arr) {
                    if (strpos($expectedU, $b) !== false) { $bucket = $b; break; }
                }
                if (!$bucket) {
                    // fallback mapping based on substrings
                    if (strpos($expectedU, 'DRIVER') !== false || strpos($expectedU, 'LICENSE') !== false) $bucket = 'DRIVER';
                    elseif (strpos($expectedU, 'PASSPORT') !== false) $bucket = 'PASSPORT';
                    elseif (strpos($expectedU, 'NATIONAL') !== false || strpos($expectedU, 'PHIL') !== false) $bucket = 'NATIONAL';
                    elseif (strpos($expectedU, 'VOTER') !== false || strpos($expectedU, 'COMELEC') !== false) $bucket = 'VOTER';
                }

                $typeMatch = null;
                if ($bucket && isset($kw[$bucket])) {
                    $typeMatch = false;
                    foreach ($kw[$bucket] as $k) { if (strpos($textU, $k) !== false) { $typeMatch = true; break; } }
                    if ($bucket === 'NATIONAL' && !$typeMatch) {
                        if (preg_match('/\b\d{4}-\d{4}-\d{4}-\d{4}\b/', $textU)) { $typeMatch = true; }
                    }
                }

                // Name matching - Improved logic
                $nameMatch = null;
                $detectedName = null;
                if (!empty($expectedParentName)) {
                    $expU = strtoupper($expectedParentName);
                    $parts = preg_split('/\s+/', $expU);
                    $last = end($parts);
                    $first = reset($parts);
                    
                    // Check for direct match first
                    $directMatch = strpos($textU, $expU) !== false;
                    
                    // Check for last name + first name match
                    $hasLast = $last ? (strpos($textU, $last) !== false) : false;
                    $hasFirst = $first ? (strpos($textU, $first) !== false) : false;
                    $lastFirstMatch = $hasLast && $hasFirst;
                    
                    // Check for comma-separated format (LAST, FIRST MIDDLE)
                    $commaFormat = false;
                    if ($last && $first) {
                        $commaPattern = $last . '\s*,\s*' . $first;
                        $commaFormat = preg_match('/' . preg_quote($commaPattern, '/') . '/i', $textU);
                    }
                    
                    // More flexible matching - check if at least 2 name parts are found
                    $namePartsFound = 0;
                    foreach ($parts as $part) {
                        if (strpos($textU, $part) !== false) {
                            $namePartsFound++;
                        }
                    }
                    $flexibleMatch = $namePartsFound >= 2;
                    
                    $nameMatch = $directMatch || $lastFirstMatch || $commaFormat || $flexibleMatch;
                    $detectedName = null; // OCR.Space free plan doesn't give structured name; keep null
                }

                $isTypeOk = ($typeMatch === true);
                $isNameOk = empty($expectedParentName) ? true : ($nameMatch === true);
                $status = ($isTypeOk && $isNameOk) ? 'valid' : 'invalid';
                $confidence = 0.75;
                echo json_encode([
                    'success' => true,
                    'status' => $status,
                    'confidence' => $confidence,
                    'ai' => [
                        'id_type_detected' => $bucket,
                        'type_match' => $typeMatch,
                        'name_detected' => $detectedName,
                        'name_match' => $nameMatch,
                        'reason' => 'OCR.Space text-based validation'
                    ]
                ]);
                exit;
            }
        } catch (Throwable $e) {
            error_log('OCR.Space validation error: ' . $e->getMessage());
            $attempts['ocr_error'] = $e->getMessage();
            // Fall through to heuristic
        }
    }

    // Fallback validation when cloud vision services are not available
    if (FALLBACK_VALIDATION_ENABLED) {
        $name = strtolower($docTypeName);
        $fname = strtolower($file['name'] ?? '');
        $map = [
            'philhealth' => ['philhealth','phic'],
            'passport' => ['passport'],
            'driver' => ['driver','license'],
            'umid' => ['umid'],
            'postal' => ['postal'],
            'tin' => ['tin'],
            'prc' => ['prc'],
            'senior' => ['senior'],
            'owwa' => ['owwa'],
            'pwd' => ['pwd'],
            'voter' => ['voter','comelec'],
            'national' => ['national id','philid','philsys'],
            'nbi' => ['nbi'],
            'police' => ['police'],
            'barangay' => ['barangay','brgy']
        ];

        $matched = false;
        $detectedType = null;
        foreach ($map as $key => $tokens) {
            if (strpos($name, $key) !== false) {
                foreach ($tokens as $t) {
                    if (strpos($fname, $t) !== false) { 
                        $matched = true; 
                        $detectedType = $key;
                        break; 
                    }
                }
                break;
            }
        }

        // Additional basic checks: ensure MIME is acceptable
        $basicOk = in_array(($file['type'] ?? ''), ['image/jpeg','image/jpg','image/png','application/pdf','image/pjpeg','image/jfif'], true);
        $typeOk = $matched && $basicOk; // require filename-based mapping + valid mime
        // We cannot verify name without OCR; if a name was provided, do NOT auto-accept
        $nameOk = empty($expectedParentName) ? false : false;

        // Return fallback result conservatively: never mark as valid without OCR
        $status = 'uncertain';
        $confidence = 0.5;
        
        echo json_encode([
            'success' => true, 
            'status' => $status, 
            'confidence' => $confidence,
            'ai' => [
                'id_type_detected' => $detectedType ?: null,
                'type_match' => $typeOk,
                'name_detected' => null,
                'name_match' => false,
                'reason' => 'No OCR available; manual review required',
                'engine' => 'fallback',
                'attempts' => $attempts
            ]
        ]);
    } else {
        // No validation available
        echo json_encode([
            'success' => true, 
            'status' => 'uncertain', 
            'confidence' => 0.3,
            'ai' => [
                'id_type_detected' => null,
                'type_match' => null,
                'name_detected' => null,
                'name_match' => null,
                'reason' => 'No validation services available'
            ]
        ]);
    }
} catch (Throwable $e) {
    error_log('validate-id error: '.$e->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error']);
}
?>


