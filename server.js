const express = require('express');
const app = express();
const port = 3000;

// 1. Import Model Database & Class OOP
const { Product, ProductionLog } = require('./models');
const PoissonAnalyzer = require('./utils/PoissonAnalyzer');
const db = require('./models');

// 2. Setup View Engine (Tampilan)
app.set('view engine', 'ejs');
app.use(express.urlencoded({ extended: true }));

// ==========================================
// ROUTE 1: HALAMAN UTAMA (DASHBOARD)
// ==========================================
app.get('/', async (req, res) => {
    try {
        // A. AMBIL DATA DARI DATABASE (Async/Await)
        const products = await Product.findAll({
            include: [{
                model: ProductionLog, 
                as: 'ProductionLogs' 
            }],
            // UPDATE: Urutkan agar data terbaru muncul paling atas
            order: [
                ['id', 'ASC'], // Produk urut abjad/ID
                [{ model: ProductionLog, as: 'ProductionLogs' }, 'date', 'DESC'] // Log urut tanggal terbaru
            ]
        });

        // B. PROSES DATA DENGAN OOP & MATEMATIKA
        const report = products.map(product => {
            const analyzer = new PoissonAnalyzer(product.ProductionLogs);
            const analysis = analyzer.getAnalysis();

            return {
                name: product.name,
                lambda: analysis.lambda,
                predictions: analysis.predictions,
                // PENTING: Kita kirim data logs asli ke frontend
                logs: product.ProductionLogs 
            };
        });

        // C. KIRIM KE TAMPILAN (EJS)
        res.render('index', { report: report });

    } catch (error) {
        console.error("Error:", error);
        res.send(`Terjadi Error: ${error.message}`);
    }
});

// ==========================================
// ROUTE TAMBAHAN: HAPUS SEMUA DATA (RESET)
// ==========================================
app.get('/clear-data', async (req, res) => {
    try {
        // 1. Hapus Log Produksi dulu (Anaknya)
        // Kita pakai 'truncate: true' agar ID-nya reset kembali ke 1
        await ProductionLog.destroy({ 
            where: {}, 
            truncate: false 
        });

        // 2. Hapus Produk (Induknya)
        await Product.destroy({ 
            where: {}, 
            truncate: false 
        });

        res.send(`
            <div style="text-align:center; font-family: sans-serif; margin-top: 50px;">
                <h1 style="color: #e74c3c;">🗑 Database Dibersihkan!</h1> 
                <p>Semua data produk dan history sudah dihapus.</p> 
                <a href='/' style="background: #3498db; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Kembali ke Dashboard</a>
            </div>
        `);
    } catch (error) {
        res.send("Gagal menghapus: " + error.message);
    }
});

// ==========================================
// ROUTE 3: HALAMAN INPUT
// ==========================================
app.get('/input', async (req, res) => {
    try {
        const products = await Product.findAll();
        res.render('form', { products });
    } catch (error) {
        res.send(error.message);
    }
});

// ==========================================
// ROUTE 4: PROSES INPUT (POST)
// ==========================================
app.post('/add-product', async (req, res) => {
    try {
        await Product.create(req.body);
        res.redirect('/input');
    } catch (error) {
        res.send(error.message);
    }
});
// ==========================================
// ROUTE 5: HAPUS DATA LOG (DELETE)
// ==========================================
app.post('/delete-log/:id', async (req, res) => {
    try {
        // Hapus data berdasarkan ID yang dikirim
        await ProductionLog.destroy({
            where: { id: req.params.id }
        });
        
        // Balik lagi ke dashboard
        res.redirect('/');
    } catch (error) {
        res.send("Gagal menghapus: " + error.message);
    }
});

// ==========================================
// ROUTE 6: EDIT DATA (UPDATE)
// ==========================================

// A. Tampilkan Halaman Edit (GET)
app.get('/edit-log/:id', async (req, res) => {
    try {
        const log = await ProductionLog.findOne({
            where: { id: req.params.id },
            include: ['Product'] // Pastikan model Product terhubung
        });

        res.render('edit', { log });
    } catch (error) {
        res.send("Error: " + error.message);
    }
});

// B. Proses Simpan Perubahan (POST)
app.post('/update-log/:id', async (req, res) => {
    try {
        const { date, total_produced, defect_count } = req.body;

        // Update data di database
        await ProductionLog.update({
            date,
            total_produced,
            defect_count
        }, {
            where: { id: req.params.id }
        });

        res.redirect('/'); // Balik ke dashboard
    } catch (error) {
        res.send("Gagal update: " + error.message);
    }
});

app.post('/add-log', async (req, res) => {
    try {
        const { productId, date, total_produced, defect_count } = req.body;
        await ProductionLog.create({ productId, date, total_produced, defect_count });
        res.redirect('/');
    } catch (error) {
        res.send(error.message);
    }
});

// JALANKAN SERVER
db.sequelize.sync().then(() => {
    app.listen(port, () => {
        console.log(`Aplikasi jalan di Port ${port}`);
    });
}).catch(err => {
    console.error("Gagal koneksi database:", err);
});