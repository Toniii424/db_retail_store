
const express = require('express');
const mysql = require('mysql2');

const app = express();
app.use(express.json());


const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',          
  database: 'retail_store', 
});


const db = pool.promise();

// 1) Create tables 
app.get('/create-tables', async (req, res) => {
  try {

        await db.execute(`
      CREATE TABLE IF NOT EXISTS Products (
        ProductID INT PRIMARY KEY AUTO_INCREMENT,
        ProductName VARCHAR(100),
        Price DECIMAL(10,2),
        StockQuantity INT,
        SupplierID INT,
        FOREIGN KEY (SupplierID) REFERENCES Suppliers(SupplierID)
      );
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS Suppliers (
        SupplierID INT PRIMARY KEY AUTO_INCREMENT,
        SupplierName VARCHAR(100),
        ContactNumber VARCHAR(50)
      );
    `);

    await db.execute(`
      CREATE TABLE IF NOT EXISTS Sales (
        SaleID INT PRIMARY KEY AUTO_INCREMENT,
        ProductID INT,
        QuantitySold INT,
        SaleDate DATE,
        FOREIGN KEY (ProductID) REFERENCES Products(ProductID)
      );
    `);

    res.json({ message: 'Tables created' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// 2) Add Category column 
app.get('/add-category', async (req, res) => {
  try {
    await db.execute(`ALTER TABLE Products ADD COLUMN Category VARCHAR(100);`);
    res.json({ message: 'Category column added' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3) Remove Category column 
app.get('/remove-category', async (req, res) => {
  try {
    await db.execute(`ALTER TABLE Products DROP COLUMN Category;`);
    res.json({ message: 'Category column removed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4) Change ContactNumber to VARCHAR(15) 
app.get('/modify-contact', async (req, res) => {
  try {
    await db.execute(`ALTER TABLE Suppliers MODIFY ContactNumber VARCHAR(15);`);
    res.json({ message: 'ContactNumber modified to VARCHAR(15)' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5) Add NOT NULL to ProductName 
app.get('/notnull-productname', async (req, res) => {
  try {
    await db.execute(`
      ALTER TABLE Products 
      MODIFY ProductName VARCHAR(100) NOT NULL;
    `);
    res.json({ message: 'ProductName set to NOT NULL' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6) Basic inserts 
app.get('/insert-data', async (req, res) => {
  try {
    // a) supplier FreshFoods
    const [supplierResult] = await db.execute(
      `INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES (?, ?)`,
      ['FreshFoods', '01001234567']
    );
    const supplierId = supplierResult.insertId;

    // b) three products by FreshFoods
    const products = [
      ['Milk', 15.00, 50],
      ['Bread', 10.00, 30],
      ['Eggs', 20.00, 40],
    ];

    const ids = [];
    for (const [name, price, stock] of products) {
      const [prodResult] = await db.execute(
        `INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID)
         VALUES (?, ?, ?, ?)`,
        [name, price, stock, supplierId]
      );
      ids.push({ name, id: prodResult.insertId });
    }

    // c) sale of 2 units of Milk on 2025-05-20
    const milk = ids.find(p => p.name === 'Milk');
    if (milk) {
      await db.execute(
        `INSERT INTO Sales (ProductID, QuantitySold, SaleDate)
         VALUES (?, ?, ?)`,
        [milk.id, 2, '2025-05-20']
      );
    }

    res.json({ message: 'Data inserted', products: ids });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7) Update Bread price to 25.00 
app.get('/update-bread-price', async (req, res) => {
  try {
    await db.execute(
      `UPDATE Products SET Price = 25.00 WHERE ProductName = ?`,
      ['Bread']
    );
    res.json({ message: 'Bread price updated to 25.00' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8) Delete product Eggs 
app.get('/delete-eggs', async (req, res) => {
  try {
    await db.execute(`DELETE FROM Products WHERE ProductName = ?`, ['Eggs']);
    res.json({ message: 'Eggs deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9) Total quantity sold for each product 
app.get('/total-sold', async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT p.ProductName,
             IFNULL(SUM(s.QuantitySold), 0) AS TotalSold
      FROM Products p
      LEFT JOIN Sales s ON p.ProductID = s.ProductID
      GROUP BY p.ProductID, p.ProductName;
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 10) Product with highest stock 
app.get('/highest-stock', async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT ProductName, StockQuantity
      FROM Products
      ORDER BY StockQuantity DESC
      LIMIT 1;
    `);
    res.json(rows[0] || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 11) Suppliers names starting with F 
app.get('/suppliers-f', async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT * FROM Suppliers WHERE SupplierName LIKE 'F%';`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 12) Products never sold 
app.get('/never-sold', async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT p.*
      FROM Products p
      LEFT JOIN Sales s ON p.ProductID = s.ProductID
      WHERE s.ProductID IS NULL;
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 13) All sales with product name + date 
app.get('/sales-with-products', async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT s.SaleID,
             p.ProductName,
             s.QuantitySold,
             s.SaleDate
      FROM Sales s
      JOIN Products p ON s.ProductID = p.ProductID;
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 14–16) Permissions: run as root or admin user 
app.get('/create-store-manager', async (req, res) => {
  try {
    await db.execute(
      `CREATE USER IF NOT EXISTS 'store_manager'@'localhost' IDENTIFIED BY 'StrongPassword123';`
    );
    await db.execute(
      `GRANT SELECT, INSERT, UPDATE ON retail_store.* TO 'store_manager'@'localhost';`
    );
    await db.execute('FLUSH PRIVILEGES;');
    res.json({ message: 'store_manager created with SELECT, INSERT, UPDATE' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/revoke-update', async (req, res) => {
  try {
    await db.execute(
      `REVOKE UPDATE ON retail_store.* FROM 'store_manager'@'localhost';`
    );
    await db.execute('FLUSH PRIVILEGES;');
    res.json({ message: 'UPDATE revoked from store_manager' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/grant-delete-sales', async (req, res) => {
  try {
    await db.execute(
      `GRANT DELETE ON retail_store.Sales TO 'store_manager'@'localhost';`
    );
    await db.execute('FLUSH PRIVILEGES;');
    res.json({ message: 'DELETE on Sales granted to store_manager' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// start server
const PORT = 3000;
app.listen(PORT, () => {
  console.log('Server running on port', PORT);
});
