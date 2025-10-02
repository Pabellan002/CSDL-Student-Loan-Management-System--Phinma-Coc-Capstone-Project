<?php
class DatabaseConnection {
    private $host = 'localhost';
    private $dbname = 'db_csdl_student_loan';
    private $username = 'root';
    private $password = '';
    private $conn = null;
    
    public function getConnection() {
        try {
            if ($this->conn === null) {
                $this->conn = new PDO(
                    "mysql:host={$this->host};dbname={$this->dbname};charset=utf8mb4",
                    $this->username,
                    $this->password,
                    [
                        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                        PDO::ATTR_EMULATE_PREPARES => false
                    ]
                );
            }
            return $this->conn;
        } catch (PDOException $e) {
            error_log("Database Connection Error: " . $e->getMessage());
            throw new Exception("Database connection failed. Please try again later.");
        }
    }
    
    public function closeConnection() {
        $this->conn = null;
    }
}

// Global connection function for backward compatibility
function getConnection() {
    $db = new DatabaseConnection();
    return $db->getConnection();
}
?>