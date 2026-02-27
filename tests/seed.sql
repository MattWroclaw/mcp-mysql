-- Seed data for integration tests
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    surname VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO users (name, surname, email) VALUES
    ('Test', 'User', 'test@example.com'),
    ('Jan', 'Kowalski', 'jan@example.com'),
    ('Anna', 'Nowak', 'anna@example.com');
