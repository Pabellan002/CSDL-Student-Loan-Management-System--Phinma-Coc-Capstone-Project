<?php

// Disable Google Vision for local/open-source OCR
define('GOOGLE_VISION_API_KEY', '');
define('GOOGLE_VISION_ENABLED', false);

// OCR.Space API Configuration  
define('OCR_SPACE_API_KEY', getenv('OCR_SPACE_API_KEY') ?: '');
define('OCR_SPACE_ENABLED', !empty(OCR_SPACE_API_KEY));

// Tesseract OCR settings (requires tesseract installed on server)
define('TESSERACT_ENABLED', true);
define('TESSERACT_BIN', 'C:\\Program Files\\Tesseract-OCR\\tesseract.exe'); // path or command name
define('TESSERACT_LANG', 'eng');

// Fallback validation settings
define('FALLBACK_VALIDATION_ENABLED', true);
define('FALLBACK_CONFIDENCE', 0.6);

// Debug mode for development
define('VISION_DEBUG_MODE', true);

// API endpoints
define('GOOGLE_VISION_ENDPOINT', 'https://vision.googleapis.com/v1/images:annotate');
define('OCR_SPACE_ENDPOINT', 'https://api.ocr.space/parse/image');

// Validation thresholds
define('MIN_CONFIDENCE_THRESHOLD', 0.7);
define('TYPE_MATCH_THRESHOLD', 0.8);
define('NAME_MATCH_THRESHOLD', 0.75);
// Temporary bypass for testing (return valid immediately)
// Disable by default for production-like behavior
if (!defined('BYPASS_VALIDATION_FOR_TESTING')) {
    define('BYPASS_VALIDATION_FOR_TESTING', false);
}
?>
