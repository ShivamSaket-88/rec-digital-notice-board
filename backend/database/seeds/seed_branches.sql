-- Seed 5 engineering branches for Rewa Engineering College
INSERT INTO branches (id, code, name) VALUES
(1, 'CSE', 'Computer Science and Engineering'),
(2, 'EC', 'Electronics and Communication Engineering'),
(3, 'EE', 'Electrical Engineering'),
(4, 'CE', 'Civil Engineering'),
(5, 'ME', 'Mechanical Engineering')
ON DUPLICATE KEY UPDATE name=VALUES(name);

-- Default Settings
INSERT INTO settings (key_name, value_text) VALUES
('approval_workflow_enabled', 'true')
ON DUPLICATE KEY UPDATE value_text=VALUES(value_text);
