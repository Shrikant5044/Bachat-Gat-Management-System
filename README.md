# Bachat-Gat-Management-System

# Bachat Gat Management System

A web-based **Bachat Gat Management System** developed as a DBMS/SQL college project. The system is designed to simplify the management of Bachat Gat members, savings, loans, repayments, and related records using a MySQL database.

## 🚀 Features

- Member management
- Bachat Gat records management
- Savings/contribution management
- Loan management
- Loan repayment tracking
- Transaction management
- Database-driven record storage
- Backend API for handling application data
- Simple web-based frontend

## 🛠️ Tech Stack

### Frontend
- HTML
- CSS
- JavaScript

### Backend
- Node.js
- Express.js

### Database
- MySQL

### Other Tools
- Git & GitHub
- VS Code

## 📂 Project Structure

```text
Bachat-Gat-Management-System/
│
├── backend/
│   ├── controllers/
│   ├── routes/
│   ├── sql/
│   ├── utils/
│   ├── db.js
│   └── server.js
│
├── frontend/
│   ├── index.html
│   ├── script.js
│   └── styles.css
│
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
🗄️ Database

The project uses MySQL as the database.

Database name:

bachatgatdb

The SQL files required for creating and working with the database are available in:

backend/sql/
⚙️ Setup & Installation
1. Clone the repository
git clone https://github.com/Shrikant5044/Bachat-Gat-Management-System.git
2. Navigate to the project
cd Bachat-Gat-Management-System
3. Install dependencies
npm install
4. Configure environment variables

Create a .env file in the project root:

DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=bachatgatdb

Do not commit the .env file to GitHub.

5. Setup MySQL database

Create the database:

CREATE DATABASE bachatgatdb;

Then execute the SQL files available in:

backend/sql/
6. Start the backend
node backend/server.js

The server will start on the configured port.

🎯 Purpose

The main objective of this project is to demonstrate how a database management system can be used to organize and manage Bachat Gat-related information efficiently.

It also demonstrates practical implementation of DBMS concepts such as:

Relational databases
Primary and foreign keys
SQL queries
CRUD operations
Database relationships
Data validation
Backend-database connectivity
📚 Academic Project

Project: Bachat Gat Management System
Domain: Database Management System (DBMS)
Database: MySQL
Type: College Project

👨‍💻 Author

Shrikant Kulkarni
