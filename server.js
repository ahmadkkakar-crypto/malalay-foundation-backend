const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const sqlite3 = require('sqlite3').verbose();
const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve your existing website from parent directory
app.use(express.static(path.join(__dirname, '..')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/admin-files', express.static(path.join(__dirname, 'public')));

// Session
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: false,
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// Database
const db = new sqlite3.Database(path.join(__dirname, process.env.DB_PATH));

// Initialize database
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS gallery_images (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        original_name TEXT NOT NULL,
        category TEXT NOT NULL,
        caption TEXT,
        filepath TEXT NOT NULL,
        uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        image_url TEXT,
        link TEXT,
        is_active INTEGER DEFAULT 1,
        display_order INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS programs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        image_url TEXT,
        button_text TEXT,
        button_link TEXT,
        display_order INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS donations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        donor_name TEXT,
        donor_email TEXT,
        amount DECIMAL(10,2),
        program TEXT,
        payment_method TEXT,
        transaction_id TEXT,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    db.run(`CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // Fundraisers/Appeals table
    db.run(`CREATE TABLE IF NOT EXISTS fundraisers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        image_url TEXT,
        target_amount DECIMAL(10,2),
        raised_amount DECIMAL(10,2) DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        is_emergency INTEGER DEFAULT 1,
        start_date DATETIME DEFAULT CURRENT_TIMESTAMP,
        end_date DATETIME,
        display_order INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
    
    // Create default admin
    const hashedPassword = bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10);
    db.run(`INSERT OR IGNORE INTO admins (username, password) VALUES (?, ?)`, 
        [process.env.ADMIN_USERNAME, hashedPassword]);
    
    // Insert default programs
    db.get(`SELECT COUNT(*) as count FROM programs`, (err, row) => {
        if (row && row.count === 0) {
            const defaultPrograms = [
                ['Women\'s Livelihood Program', 'Providing livestock and training to women without male support to help them generate sustainable income for their families.', '/images/women livelihood program/livelihood.svg', 'Support This Program', '#donate', 1],
                ['Water Well Projects', 'Digging and maintaining clean water sources in drought-affected villages to prevent disease and support agriculture.', '/images/well program/well.jpg', 'Fund a Well', '#donate', 2],
                ['Medical Assistance', 'Providing emergency medical care and medications to those who cannot afford treatment, with special focus on women and children.', '/images/medical/thumb_400.jpg', 'Save a Life', '#donate', 3],
                ['Women\'s Education Support', 'Providing educational opportunities, literacy programs, and vocational training for women and girls to build a brighter future.', '/images/women education/IMG-20250515-WA0011.jpg', 'Support Education', '#donate', 4],
                ['Orphan Self-Reliance Program', 'Helping orphans become self-reliance through education, vocational training, and startup support for small businesses.', '/images/hand-circle1.svg', 'Support Orphans', '#donate', 5]
            ];
            
            defaultPrograms.forEach(program => {
                db.run(`INSERT INTO programs (title, description, image_url, button_text, button_link, display_order) VALUES (?, ?, ?, ?, ?, ?)`, program);
            });
        }
    });
    
    // Default settings
    db.run(`INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`, ['hero_title', 'Empowering Women, Saving Lives, Building Hope']);
    db.run(`INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`, ['hero_subtitle', 'Providing sustainable solutions for vulnerable women, orphans, and communities in Afghanistan']);
});

// File upload configuration
const storage = multer.diskStorage({
    destination: function(req, file, cb) {
        let uploadPath = path.join(__dirname, 'uploads/');
        fs.ensureDirSync(uploadPath);
        cb(null, uploadPath);
    },
    filename: function(req, file, cb) {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage, 
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only images are allowed.'));
        }
    }
});

// Authentication middleware
function isAuthenticated(req, res, next) {
    if (req.session && req.session.isAdmin) return next();
    res.status(401).json({ error: 'Unauthorized' });
}

// ============ API ROUTES ============

// Auth
app.post('/api/admin/login', async (req, res) => {
    const { username, password } = req.body;
    db.get(`SELECT * FROM admins WHERE username = ?`, [username], async (err, admin) => {
        if (err || !admin) return res.status(401).json({ error: 'Invalid credentials' });
        const isValid = await bcrypt.compare(password, admin.password);
        if (!isValid) return res.status(401).json({ error: 'Invalid credentials' });
        req.session.isAdmin = true;
        req.session.adminId = admin.id;
        res.json({ success: true });
    });
});

app.post('/api/admin/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

app.get('/api/admin/check-auth', (req, res) => {
    res.json({ authenticated: req.session && req.session.isAdmin });
});

// Gallery
app.get('/api/gallery', (req, res) => {
    const category = req.query.category;
    let query = `SELECT * FROM gallery_images`;
    let params = [];
    if (category && category !== 'all') {
        query += ` WHERE category = ?`;
        params.push(category);
    }
    query += ` ORDER BY uploaded_at DESC`;
    db.all(query, params, (err, images) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(images);
    });
});

app.post('/api/admin/gallery/upload', isAuthenticated, upload.single('image'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file' });
    const { category, caption } = req.body;
    const filepath = '/uploads/' + req.file.filename;
    db.run(`INSERT INTO gallery_images (filename, original_name, category, caption, filepath) VALUES (?, ?, ?, ?, ?)`,
        [req.file.filename, req.file.originalname, category, caption, filepath],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id: this.lastID });
        });
});

app.delete('/api/admin/gallery/:id', isAuthenticated, (req, res) => {
    db.run(`DELETE FROM gallery_images WHERE id = ?`, [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// Events
app.get('/api/events', (req, res) => {
    db.all(`SELECT * FROM events WHERE is_active = 1 ORDER BY display_order ASC`, (err, events) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(events);
    });
});

app.get('/api/admin/events', isAuthenticated, (req, res) => {
    db.all(`SELECT * FROM events ORDER BY display_order ASC`, (err, events) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(events);
    });
});

app.post('/api/admin/events', isAuthenticated, (req, res) => {
    const { title, description, link, is_active, display_order } = req.body;
    db.run(`INSERT INTO events (title, description, link, is_active, display_order) VALUES (?, ?, ?, ?, ?)`,
        [title, description, link, is_active || 1, display_order || 0],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id: this.lastID });
        });
});

app.put('/api/admin/events/:id', isAuthenticated, (req, res) => {
    const { title, description, link, is_active, display_order } = req.body;
    db.run(`UPDATE events SET title=?, description=?, link=?, is_active=?, display_order=? WHERE id=?`,
        [title, description, link, is_active, display_order, req.params.id],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
});

app.delete('/api/admin/events/:id', isAuthenticated, (req, res) => {
    db.run(`DELETE FROM events WHERE id=?`, [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// Programs
app.get('/api/programs', (req, res) => {
    db.all(`SELECT * FROM programs WHERE is_active=1 ORDER BY display_order`, (err, programs) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(programs);
    });
});

app.get('/api/admin/programs', isAuthenticated, (req, res) => {
    db.all(`SELECT * FROM programs ORDER BY display_order`, (err, programs) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(programs);
    });
});

app.put('/api/admin/programs/:id', isAuthenticated, (req, res) => {
    const { title, description, button_text, button_link, display_order, is_active } = req.body;
    db.run(`UPDATE programs SET title=?, description=?, button_text=?, button_link=?, display_order=?, is_active=? WHERE id=?`,
        [title, description, button_text, button_link, display_order, is_active, req.params.id],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
});

// Donations
app.post('/api/donations', (req, res) => {
    const { donor_name, donor_email, amount, program } = req.body;
    
    db.run(`INSERT INTO donations (donor_name, donor_email, amount, program, status) VALUES (?, ?, ?, ?, ?)`,
        [donor_name, donor_email, amount, program, 'completed'],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            
            if (program === 'emergency') {
                db.get(`SELECT id FROM fundraisers WHERE is_active = 1 AND is_emergency = 1 LIMIT 1`, (err, fundraiser) => {
                    if (err || !fundraiser) {
                        return res.json({ success: true, id: this.lastID });
                    }
                    
                    db.run(`UPDATE fundraisers SET raised_amount = raised_amount + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                        [amount, fundraiser.id],
                        (updateErr) => {
                            if (updateErr) console.error('Error updating fundraiser:', updateErr);
                            res.json({ success: true, id: this.lastID });
                        });
                });
            } else {
                res.json({ success: true, id: this.lastID });
            }
        });
});

app.get('/api/admin/donations', isAuthenticated, (req, res) => {
    db.all(`SELECT * FROM donations ORDER BY created_at DESC LIMIT 100`, (err, donations) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(donations);
    });
});

app.get('/api/admin/donation-stats', isAuthenticated, (req, res) => {
    db.get(`SELECT SUM(amount) as total, COUNT(*) as count FROM donations WHERE status='completed'`, (err, stats) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(stats || { total: 0, count: 0 });
    });
});

// Settings
app.get('/api/settings', (req, res) => {
    db.all(`SELECT * FROM settings`, (err, settings) => {
        if (err) return res.status(500).json({ error: err.message });
        const obj = {};
        settings.forEach(s => obj[s.key] = s.value);
        res.json(obj);
    });
});

app.put('/api/admin/settings', isAuthenticated, (req, res) => {
    const settings = req.body;
    const promises = Object.keys(settings).map(key => {
        return new Promise((resolve, reject) => {
            db.run(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`, [key, settings[key]], (err) => {
                if (err) reject(err);
                else resolve();
            });
        });
    });
    Promise.all(promises).then(() => res.json({ success: true }))
        .catch(err => res.status(500).json({ error: err.message }));
});

// ============= FUNDRAISER/APPEAL ROUTES =============

app.get('/api/active-appeal', (req, res) => {
    db.get(`SELECT * FROM fundraisers WHERE is_active = 1 AND is_emergency = 1 ORDER BY display_order ASC LIMIT 1`, (err, fundraiser) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(fundraiser || null);
    });
});

app.get('/api/admin/fundraisers', isAuthenticated, (req, res) => {
    db.all(`SELECT * FROM fundraisers ORDER BY created_at DESC`, (err, fundraisers) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(fundraisers);
    });
});

app.post('/api/admin/fundraisers', isAuthenticated, upload.single('image'), (req, res) => {
    const { title, description, target_amount, raised_amount, is_active, is_emergency, end_date } = req.body;
    let image_url = req.body.image_url;
    
    if (req.file) {
        image_url = '/uploads/' + req.file.filename;
    }
    
    db.run(`INSERT INTO fundraisers (title, description, image_url, target_amount, raised_amount, is_active, is_emergency, end_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [title, description, image_url, target_amount, raised_amount || 0, is_active || 1, is_emergency || 1, end_date || null],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true, id: this.lastID });
        });
});

app.put('/api/admin/fundraisers/:id', isAuthenticated, (req, res) => {
    const { title, description, target_amount, raised_amount, is_active, is_emergency, end_date } = req.body;
    const id = req.params.id;
    
    db.run(`UPDATE fundraisers SET title=?, description=?, target_amount=?, raised_amount=?, is_active=?, is_emergency=?, end_date=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`,
        [title, description, target_amount, raised_amount, is_active, is_emergency, end_date, id],
        function(err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ success: true });
        });
});

app.delete('/api/admin/fundraisers/:id', isAuthenticated, (req, res) => {
    db.run(`DELETE FROM fundraisers WHERE id=?`, [req.params.id], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

// Serve admin pages
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'public/admin/login.html'));
});

app.get('/admin/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public/admin/dashboard.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`\n========================================`);
    console.log(`✅ Malalay Foundation Admin Portal`);
    console.log(`========================================`);
    console.log(`📱 Website: http://localhost:${PORT}`);
    console.log(`🔐 Admin Login: http://localhost:${PORT}/admin`);
    console.log(`👤 Username: ${process.env.ADMIN_USERNAME}`);
    console.log(`🔑 Password: ${process.env.ADMIN_PASSWORD}`);
    console.log(`========================================\n`);
});