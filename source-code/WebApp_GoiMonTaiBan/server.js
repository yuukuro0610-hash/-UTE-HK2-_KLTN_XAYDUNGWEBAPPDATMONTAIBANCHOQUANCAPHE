const express = require('express');
const app = express();
const path = require('path');
const db = require('./database/db');
const session = require('express-session');
require('dotenv').config();

// ==========================================
// PHẦN 1: CẤU HÌNH HỆ THỐNG
// ==========================================
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: process.env.SESSION_SECRET || 'coffee_house_secret_key_2026',
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 24 * 60 * 60 * 1000 } 
}));

const multer = require('multer');

// ==========================================
// CHUYỂN TÊN MÓN THÀNH TÊN FILE
// ==========================================
function createImageName(name) {

    return name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9\-]/g, '');

}

const storage = multer.diskStorage({

    destination: (req, file, cb) =>
        cb(null, './public/images'),

    filename: (req, file, cb) => {

        const productName =
            req.body.name || 'san-pham';

        const imageName =
            createImageName(productName);

        const extension =
            path.extname(file.originalname);

        cb(
            null,
            imageName +
            '-' +
            Date.now() +
            extension
        );

    }

});

const upload = multer({ storage: storage });

const requireLogin = (req, res, next) => {
    if (req.session.isLoggedIn) next();
    else res.redirect('/login');
};
require('./kiosk-admin')(app, db, requireLogin);
require('./chatbox')(app, db);
const requireAdmin = (req, res, next) => {
    if (req.session.isLoggedIn && req.session.role === 'admin') {
        next(); // Nếu là admin -> cho đi qua
    } else {
        // Nếu là staff -> chặn lại, báo lỗi
        res.status(403).json({ success: false, message: "Lỗi phân quyền: Chỉ Admin mới có thể thực hiện thao tác này!" });
    }
};

// ==========================================
// PHẦN 2: XỬ LÝ /view-orderẬP / ĐĂNG XUẤT
// ==========================================
app.get('/login', (req, res) => {
    if (req.session.isLoggedIn) return res.redirect('/admin');
    res.render('login');
});

app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    
    try {
        // Truy vấn CSDL kiểm tra user
        const [users] = await db.query('SELECT * FROM users WHERE username = ? AND password = ? AND is_active = 1', [username, password]);
        

        if (users.length > 0) {
            // Đăng nhập thành công
            const user = users[0];
            req.session.isLoggedIn = true;
            req.session.username = user.username;
            req.session.fullName = user.full_name; // Lưu Tên đầy đủ
            req.session.role = user.role;          // Lưu Quyền (admin/staff)
            
            res.status(200).json({ success: true, redirectUrl: '/admin' });
        } else {
            // Đăng nhập thất bại
            res.status(401).json({ success: false, message: 'Sai tài khoản hoặc mật khẩu!' });
        }
    } catch (error) {
        console.error("Lỗi đăng nhập:", error);
        res.status(500).send("Lỗi máy chủ nội bộ");
    }
});

// ==========================================
// ĐĂNG XUẤT (Nếu bạn chưa có thì thêm vào luôn nhé)
// ==========================================
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});
// ==========================================
// ADMIN
// ==========================================
app.get('/admin', requireLogin, async (req, res) => {
  const currentTab = req.query.tab || 'dashboard';

  try {
    let data = {
      stats: {},
      tables: [],
      products: [],
      categories: [],
      toppings: []
    };
    let topProducts = [];

    // ==========================================
    // DASHBOARD (TÁI CẤU TRÚC THEO YÊU CẦU CỦA GIẢNG VIÊN)
    // ==========================================
    if (currentTab === 'dashboard') {
        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth() + 1;
        
        // HÀM 1: Sinh danh sách Tuần trong năm (Format: Tuần X (Từ - Đến))
        function getWeeksOfYear(year) {
            const weeks = [];
            let d = new Date(year, 0, 1);
            // Lùi về ngày Thứ 2 gần nhất của đầu năm
            while (d.getDay() !== 1) d.setDate(d.getDate() - 1); 
            
            let weekCount = 1;
            while (d.getFullYear() <= year) {
                let endD = new Date(d);
                endD.setDate(endD.getDate() + 6); // Cộng 6 ngày để ra Chủ Nhật
                
                let startStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
                let endStr = `${endD.getFullYear()}-${String(endD.getMonth()+1).padStart(2,'0')}-${String(endD.getDate()).padStart(2,'0')}`;
                let label = `Tuần ${weekCount} (${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')} đến ${String(endD.getDate()).padStart(2,'0')}/${String(endD.getMonth()+1).padStart(2,'0')})`;
                
                weeks.push({ value: `${startStr}_${endStr}`, label });
                
                d.setDate(d.getDate() + 7); // Sang thứ 2 tuần tiếp theo
                weekCount++;
                if (d.getFullYear() > year) break;
            }
            return weeks;
        }

        const weeksList = getWeeksOfYear(currentYear);
        
        // Tìm Tuần hiện tại để làm mặc định hiển thị
        let defaultWeekValue = weeksList[0]?.value;
        const todayStr = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
        for (const w of weeksList) {
            if (todayStr >= w.value.split('_')[0] && todayStr <= w.value.split('_')[1]) {
                defaultWeekValue = w.value;
                break;
            }
        }

        // --- NHẬN THAM SỐ LỌC CHO BIỂU ĐỒ ---
        const selectedWeek = req.query.week || defaultWeekValue;
        const selectedYear = req.query.year || currentYear;
        const [fromDate, toDate] = selectedWeek.split('_');

        // --- NHẬN THAM SỐ LỌC CHO CÁC Ô SỐ TIỀN ---
        const selectedRevWeek = req.query.rev_week || defaultWeekValue;
        const selectedRevMonth = req.query.rev_month || currentMonth;
        const selectedRevYear = req.query.rev_year || currentYear;
        const [revFromDate, revToDate] = selectedRevWeek.split('_');

        // 1. Thống kê Card cố định (Hôm nay)
        const [todayRows] = await db.query(`
            SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders
            WHERE payment_status = 'đã thanh toán' AND DATE(created_at) = CURDATE()
        `);

        // 2. Thống kê Card Tuần (Theo bộ lọc hoặc mặc định tuần này)
        const [weekRows] = await db.query(`
            SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders
            WHERE payment_status = 'đã thanh toán' 
            AND DATE(created_at) BETWEEN ? AND ?
        `, [revFromDate, revToDate]);

        // 3. Thống kê Card Tháng (Theo bộ lọc hoặc mặc định tháng này/năm này)
        const [monthRows] = await db.query(`
            SELECT COALESCE(SUM(total_amount), 0) AS total FROM orders
            WHERE payment_status = 'đã thanh toán' 
            AND MONTH(created_at) = ? AND YEAR(created_at) = ?
        `, [selectedRevMonth, selectedRevYear]);

        // 4. BIỂU ĐỒ 1: KẾT QUẢ THEO TUẦN ĐÃ CHỌN
        const [chartRows] = await db.query(`
            SELECT DATE(created_at) AS order_date, SUM(total_amount) AS revenue
            FROM orders
            WHERE payment_status = 'đã thanh toán' AND DATE(created_at) BETWEEN ? AND ?
            GROUP BY DATE(created_at)
        `, [fromDate, toDate]);

        const labels = [];
        const revenues = [];
        const revenueMap = {};

        chartRows.forEach(row => {
            const d = new Date(row.order_date);
            const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            revenueMap[dateStr] = Number(row.revenue);
        });

        // Đổ đủ 7 ngày, nếu ngày ế không có đơn thì gán số 0
        let startD = new Date(fromDate);
        let endD = new Date(toDate);
        for (let d = new Date(startD); d <= endD; d.setDate(d.getDate() + 1)) {
            const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            const displayStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
            labels.push(displayStr);
            revenues.push(revenueMap[dateStr] || 0);
        }

        // 5. BIỂU ĐỒ 2: KẾT QUẢ THEO NĂM ĐÃ CHỌN
        const [monthChartRows] = await db.query(`
            SELECT MONTH(created_at) AS month, SUM(total_amount) AS revenue
            FROM orders
            WHERE payment_status = 'đã thanh toán' AND YEAR(created_at) = ?
            GROUP BY MONTH(created_at)
        `, [selectedYear]);

        const monthLabels = ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12'];
        const monthRevenues = new Array(12).fill(0);
        
        monthChartRows.forEach(row => {
            monthRevenues[row.month - 1] = Number(row.revenue);
        });

        const [topProductsData] = await db.query('SELECT * FROM top_products LIMIT 5');
        topProducts = topProductsData;

        // 6. Trả dữ liệu ra Giao diện
        data.stats = {
            todayRevenue: Number(todayRows[0].total),
            weekRevenue: Number(weekRows[0].total),
            monthRevenue: Number(monthRows[0].total),
            chart: { labels, revenues },
            monthChart: { labels: monthLabels, revenues: monthRevenues },
            weeksList,         // Mảng danh sách các tuần
            selectedWeek,      // Tuần đang chọn cho biểu đồ
            selectedYear,      // Năm đang chọn cho biểu đồ
            selectedRevWeek,   // Tuần đang chọn cho ô doanh thu
            selectedRevMonth,  // Tháng đang chọn cho ô doanh thu
            selectedRevYear    // Năm đang chọn cho ô doanh thu
        };
    }
    // ==========================================
    // SƠ ĐỒ BÀN
    // ==========================================
    else if (currentTab === 'tables') {
      const [tableRows] = await db.query(`
        SELECT t.*, o.id AS order_id, o.total_amount
        FROM tables t
        LEFT JOIN orders o ON t.id = o.table_id AND o.payment_status = 'chờ thanh toán'
      `);

      for (let table of tableRows) {
        if (table.order_id) {
          const [items] = await db.query(`
            SELECT od.*, p.name FROM order_details od
            JOIN products p ON od.product_id = p.id
            WHERE od.order_id = ?
          `, [table.order_id]);
          table.order_items = items;
        } else {
          table.order_items = [];
        }
      }
      data.tables = tableRows;
    }

    // ==========================================
    // QUẢN LÝ SẢN PHẨM (Đã sửa đổi sắp xếp A -> Z theo tên)
    // ==========================================
    else if (currentTab === 'products') {
      const [productRows] = await db.query(`
        SELECT p.*, c.name AS category_name
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        ORDER BY p.name ASC
      `);
      const [categoryRows] = await db.query(`SELECT * FROM categories`);
      const [toppingRows] = await db.query(`SELECT * FROM toppings WHERE is_available = 1`);

      data.products = productRows;
      data.categories = categoryRows;
      data.toppings = toppingRows;
    }

    // ==========================================
    // QUẢN LÝ NHÂN SỰ (CHỈ DÀNH CHO ADMIN)
    // ==========================================
    else if (currentTab === 'users' && req.session.role === 'admin') {
      // Đã thêm is_active vào đây
      const [users] = await db.query('SELECT id, username, full_name, role, is_active FROM users');
      data.users = users;
    }

    // ==========================================
    // HIỂN THỊ GIAO DIỆN
    // ==========================================
    res.render('main_app', {
      currentTab,
      data,
      username: req.session.username,
      fullName: req.session.fullName,
      role: req.session.role,
      // Đã bổ sung logic để hiển thị tiêu đề "Quản lý nhân sự"
      tabTitle: currentTab === 'dashboard' ? 'Thống kê' 
              : currentTab === 'tables' ? 'Sơ đồ bàn' 
              : currentTab === 'users' ? 'Quản lý nhân sự' 
              : 'Thực đơn',
      topProducts: topProducts  
    });
    

  } catch (err) {
    console.error(err);
    res.status(500).send('Lỗi Server: ' + err.message);
  }
});

// ==========================================
// ROOT
// ==========================================

app.get('/',
(req, res) => {

    res.redirect('/login');

});

// ==========================================
// PHẦN 6: KHỞI CHẠY SERVER
// ==========================================
app.get('/', (req, res) => res.redirect('/login'));
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`✅ Hệ thống đang chạy tại: http://localhost:${PORT}`);
});

// ==========================================
// UPDATE TRẠNG THÁI MÓN
// ==========================================
app.post('/admin/products/update-status/:id', requireLogin, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { is_available } = req.body;

    await db.query(
      `UPDATE products SET is_available = ? WHERE id = ?`,
      [is_available, id]
    );

    res.json({ success: true });

  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ==========================================
// QR code
// ==========================================

// 1. API Chuyển trạng thái bàn thành "Bận" (Sửa lại cho ngắn gọn để vừa DB)
app.post('/admin/tables/:id/occupy', requireLogin, async (req, res) => {
    try {
        // Thay chữ 'Đang có khách' thành chữ 'Bận'
        await db.query("UPDATE tables SET status = 'đang dùng' WHERE id = ?", [req.params.id]);
        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false });
    }
});

// Xác nhận các hóa đơn khách đã báo chuyển khoản, nhưng giữ bàn đang dùng.
app.post('/admin/tables/:id/confirm-payment', requireLogin, async (req, res) => {
    try {
        const tableId = req.params.id;
        const [result] = await db.query(
            `UPDATE orders
             SET payment_status = 'đã thanh toán'
             WHERE table_id = ?
               AND payment_status = 'khách báo đã chuyển khoản'
               AND order_status NOT IN ('đã xong', 'hủy')`,
            [tableId]
        );

        if (result.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message: 'Không có hóa đơn nào đang chờ xác nhận thanh toán.'
            });
        }

        // Chỉ cập nhật hóa đơn; không đổi trạng thái bàn thành trống.
        res.json({ success: true, updatedOrders: result.affectedRows });
    } catch (err) {
        console.error('Lỗi xác nhận thanh toán:', err);
        res.status(500).json({
            success: false,
            message: 'Không thể xác nhận thanh toán.'
        });
    }
});

// 2. API Chuyển trạng thái bàn thành "trống" (Khách trả bàn)
app.post('/admin/tables/:id/clear', requireLogin, async (req, res) => {
    try {
        const tableId = req.params.id;

        // 1. Đổi trạng thái bàn thành trống
        await db.query("UPDATE tables SET status = 'trống' WHERE id = ?", [tableId]);

        // 2. Tìm TẤT CẢ các hóa đơn chưa đóng của bàn này
        // (Dùng toán tử != để bốc hết những đơn không phải 'đã xong' hoặc 'hủy')
        const [activeOrders] = await db.query(
            "SELECT id FROM orders WHERE table_id = ? AND order_status != 'đã xong' AND order_status != 'hủy'",
            [tableId]
        );

        // 3. Nếu tìm thấy hóa đơn dở dang, tiến hành "Đóng sổ" bằng chữ 'đã xong'
        if (activeOrders.length > 0) {
            const orderIds = activeOrders.map(order => order.id);

            // Chuyển toàn bộ món ăn thành 'đã xong'
            await db.query(
                "UPDATE order_details SET status = 'đã xong' WHERE order_id IN (?)",
                [orderIds]
            );

            // Chuyển toàn bộ hóa đơn thành 'đã xong'
            await db.query(
                "UPDATE orders SET order_status = 'đã xong', payment_status = 'đã thanh toán' WHERE id IN (?)",
                [orderIds]
            );
        }

        res.json({ success: true });
    } catch (err) {
        console.error("Lỗi khi trả bàn chi tiết:", err); 
        res.status(500).json({ success: false });
    }
});

// ==========================================
// PHẦN 4: API QUẢN LÝ (THỰC ĐƠN)
// ==========================================

// CHỈNH SỬA ĐOẠN 1: ROUTE THÊM MÓN THEO YÊU CẦU MỚI (HỖ TRỢ SIZE S, M, L)
// [SỬA ĐỔI] Route thêm món - Thêm tầng check trùng dữ liệu
app.post('/admin/products/add', requireLogin, requireAdmin, upload.single('image'), async (req, res) => {
    try {
        const { name, category_id, price_s, price_m, price_l, is_available } = req.body; // [GIỮ NGUYÊN]
        // [THÊM MỚI] So sánh DB xem tên món nhập vào đã tồn tại chưa (đưa về chữ thường và xóa khoảng trắng)
        const [existingProduct] = await db.query(
            "SELECT id FROM products WHERE LOWER(TRIM(name)) = LOWER(TRIM(?))", [name]
        );
        // [THÊM MỚI] Ngắt tiến trình và gửi mã 409 nếu trùng tên
        if (existingProduct && existingProduct.length > 0) {
            return res.status(409).json({ code: 'DUPLICATE_NAME', message: 'Tên món ăn đã tồn tại.' });
        }
        const image_url = req.file ? req.file.filename : 'default_product.png'; // [GIỮ NGUYÊN]
        // [GIỮ NGUYÊN] Lệnh INSERT INTO cũ (có bọc thêm .trim() cho biến name để làm sạch dữ liệu)
        await db.query(
            `INSERT INTO products (name, category_id, price_s, price_m, price_l, is_available, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [name.trim(), category_id, price_s, price_m, price_l, is_available, image_url]
        );
        res.status(200).send("Thêm thành công");
    } catch (err) { console.error(err); res.status(500).send("Lỗi Server"); }
});

// [SỬA ĐỔI] Route cập nhật món - Thêm tầng check trùng loại trừ chính nó
app.post('/admin/products/update/:id', requireLogin, requireAdmin, upload.single('image'), async (req, res) => {
    try {
        const productId = req.params.id; // [GIỮ NGUYÊN]
        const { name, category_id, price_s, price_m, price_l, is_available } = req.body; // [GIỮ NGUYÊN]
        // [THÊM MỚI] So sánh trùng tên với các hàng khác trong bảng nhưng phải bỏ qua ID của chính nó (id != ?)
        const [existingProduct] = await db.query(
            "SELECT id FROM products WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) AND id != ?", [name, productId]
        );
        // [THÊM MỚI] Trả về mã lỗi nếu người dùng sửa tên bị trùng với một món khác có sẵn
        if (existingProduct && existingProduct.length > 0) {
            return res.status(409).json({ code: 'DUPLICATE_NAME', message: 'Tên món ăn đã bị trùng.' });
        }
        // [GIỮ NGUYÊN] Logic cập nhật phân nhánh có/không có file ảnh (có bọc thêm .trim() cho biến name)
        if (req.file) {
            await db.query(
                `UPDATE products SET name=?, category_id=?, price_s=?, price_m=?, price_l=?, is_available=?, image_url=? WHERE id=?`,
                [name.trim(), category_id, price_s, price_m, price_l, is_available, req.file.filename, productId]
            );
        } else {
            await db.query(
                `UPDATE products SET name=?, category_id=?, price_s=?, price_m=?, price_l=?, is_available=? WHERE id=?`,
                [name.trim(), category_id, price_s, price_m, price_l, is_available, productId]
            );
        }
        res.status(200).send("Cập nhật thành công");
    } catch (err) { console.error(err); res.status(500).send("Lỗi Server"); }
});
app.delete('/admin/products/delete/:id', requireLogin, requireAdmin, async (req, res) => {
    try {
        await db.query("DELETE FROM products WHERE id = ?", [req.params.id]);
        res.status(200).send("Xóa thành công");
    } catch (err) { res.status(500).send("Lỗi Server"); }
});
// ==========================================
// TRANG KHÁCH HÀNG (QUÉT QR & ORDER)
// ==========================================

// 1. Hiển thị Menu cho khách (CÓ KIỂM TRA BẢO MẬT BÀN)
app.get('/menu', async (req, res) => {
    try {
        const tableId = req.query.table;

        // Nếu khách truy cập mà không có ID bàn (quét mã sai)
        if (!tableId) {
            return res.send('<h2 style="text-align:center; padding: 50px; font-family: sans-serif;">Mã QR không hợp lệ!</h2>');
        }

        // Truy vấn CSDL xem bàn này đang ở trạng thái nào
        const [tables] = await db.query('SELECT * FROM tables WHERE id = ?', [tableId]);
        
        // Nếu không tìm thấy bàn trong Database
        if (tables.length === 0) {
            return res.send('<h2 style="text-align:center; padding: 50px; font-family: sans-serif;">Bàn không tồn tại!</h2>');
        }

        const table = tables[0];

        // LOGIC KHÓA BÀN: Nếu bàn vẫn báo 'trống' (Chưa bấm Xác nhận in QR)
        if (table.status === 'trống') {
            return res.send(`
                <div style="text-align:center; padding: 50px; font-family: sans-serif;">
                    <h1 style="font-size: 50px; margin-bottom: 10px;">🔒</h1>
                    <h2>Bàn chưa được mở!</h2>
                    <p style="color: #666; line-height: 1.5;">
                        Mã QR này hiện chưa được kích hoạt.<br>
                        Vui lòng đợi nhân viên tại quầy xác nhận mở bàn, sau đó <b>quét lại mã</b> nhé!
                    </p>
                </div>
            `);
        }

        // Nếu vượt qua hết các bước trên (Bàn đang có khách), mới cho hiển thị giao diện
        res.render('menu_khach', { tableId: table.table_number }); 

    } catch (err) {
        console.error(err);
        res.status(500).send("Lỗi hệ thống.");
    }
});
// Danh sách chứa các bàn đang nhấn chuông
let activeCalls = [];

// 1. API Khách hàng bấm nút gọi
app.post('/api/call-staff', (req, res) => {
    const { tableId } = req.body;
    // Nếu bàn này chưa có trong danh sách gọi thì thêm vào
    if (!activeCalls.includes(tableId)) {
        activeCalls.push(tableId);
    }
    res.json({ success: true });
});

// 2. API Admin liên tục hỏi xem có ai gọi không
app.get('/admin/api/check-calls', requireLogin, (req, res) => {
    res.json({ calls: activeCalls });
});

// 3. API Admin xác nhận đã ra hỗ trợ khách (Tắt chuông)
app.post('/admin/api/clear-call', requireLogin, (req, res) => {
    const { tableId } = req.body;
    // Xóa bàn này khỏi danh sách đang gọi
    activeCalls = activeCalls.filter(id => id !== tableId);
    res.json({ success: true });
});

// THUC DON CHO KHACH //
// Đường dẫn lấy thực đơn (Đã sửa lỗi Promise)
app.get('/kiosk', async (req, res) => {
    try {
        const [categories] = await db.query("SELECT * FROM categories");
        const [products] = await db.query("SELECT * FROM products WHERE is_available = 1");
        const [toppings] = await db.query("SELECT * FROM toppings WHERE is_available = 1");
        
        res.render('kiosk_fast', { categories, products, toppings });
    } catch (err) {
        console.error(err);
        res.status(500).send("Lỗi hệ thống");
    }
});

app.get('/kiosk-order', async (req, res) => {
    try {
        const [categories] = await db.query("SELECT * FROM categories");
        const [products] = await db.query("SELECT * FROM products WHERE is_available = 1");
        const [toppings] = await db.query("SELECT * FROM toppings WHERE is_available = 1");
        
        res.render('kiosk_fast', {
            categories,
            products,
            toppings
        });
    } catch (err) {
        console.error("Lỗi tải Kiosk nhanh:", err);
        res.status(500).send("Lỗi hệ thống");
    }
});

// Đường dẫn lấy thực đơn (Dùng chung cho cả Bàn tại quán & Kiosk mang về)
app.get('/chon-mon', async (req, res) => {
    try {
        const tableId = req.query.table || 'Unknown';

        const [categories] = await db.query("SELECT * FROM categories");
        const [products] = await db.query("SELECT * FROM products WHERE is_available = 1");
        const [toppings] = await db.query("SELECT * FROM toppings WHERE is_available = 1");
        
        res.render('chon_mon', {
            tableId: tableId,
            categories: categories,
            products: products,
            toppings: toppings
        });

    } catch (err) {
        console.error("Lỗi khi tải thực đơn:", err);
        res.status(500).send("Đã xảy ra lỗi khi tải dữ liệu thực đơn!");
    }
});

// API LƯU ĐƠN HÀNG VÀO DATABASE (HỖ TRỢ CẢ TẠI BÀN & KIOSK MANG VỀ)
app.post('/api/place-order', async (req, res) => {
    try {
        const { tableId, cartItems } = req.body;

        if (!cartItems || cartItems.length === 0) {
            return res.status(400).json({ success: false, message: "Giỏ hàng rỗng" });
        }

        // Kiểm tra xem đây có phải đơn từ màn hình Kiosk Mang Về không
        const isTakeaway = (tableId === 'takeaway' || tableId === 'Mang về');
        let realTableId = null;

        // BƯỚC 1: Nếu là khách ngồi tại bàn thì mới kiểm tra ID bàn trong bảng tables
        if (!isTakeaway) {
            const [tables] = await db.query('SELECT id FROM tables WHERE id = ? OR table_number = ?', [tableId, tableId]);
            if (tables.length === 0) {
                return res.status(400).json({ success: false, message: "Không tìm thấy bàn" });
            }
            realTableId = tables[0].id;
        }

        // BƯỚC 2: Tính tổng tiền của ĐỢT ĐẶT MÓN NÀY
        let newItemsTotal = 0;
        cartItems.forEach(item => { 
            newItemsTotal += (Number(item.basePrice) * item.quantity); 
        });

        // BƯỚC 3: XỬ LÝ HÓA ĐƠN (TẠI BÀN THÌ GỘP BILL, MANG VỀ THÌ TẠO ĐƠN MỚI ĐỘC LẬP)
        let finalOrderId; 

        if (!isTakeaway) {
            // --- LUỒNG KHÁCH TẠI BÀN: Tìm bill đang mở để gộp ---
            const [existingOrders] = await db.query(
                `SELECT id, total_amount FROM orders 
                 WHERE table_id = ? AND payment_status = 'chưa thanh toán' AND order_status != 'hủy' 
                 LIMIT 1`,
                [realTableId]
            );

            if (existingOrders.length > 0) {
                finalOrderId = existingOrders[0].id;
                await db.query(
                    `UPDATE orders SET total_amount = total_amount + ? WHERE id = ?`,
                    [newItemsTotal, finalOrderId]
                );
            } else {
                const [orderResult] = await db.query(
                    `INSERT INTO orders (table_id, total_amount, payment_method, payment_status, order_status, created_at) 
                     VALUES (?, ?, 'tiền mặt', 'chưa thanh toán', 'đang chờ', NOW())`,
                    [realTableId, newItemsTotal]
                );
                finalOrderId = orderResult.insertId;
            }
        } else {
            // --- LUỒNG KIOSK MANG VỀ: Luôn tạo hóa đơn mới (table_id = NULL) cho mỗi lượt khách ---
            const [orderResult] = await db.query(
                `INSERT INTO orders (table_id, total_amount, payment_method, payment_status, order_status, created_at) 
                 VALUES (NULL, ?, 'tiền mặt', 'chưa thanh toán', 'đang chờ', NOW())`,
                [newItemsTotal]
            );
            finalOrderId = orderResult.insertId;
        }

        // BƯỚC 4: LƯU CHI TIẾT MÓN VÀO BẢNG order_details
        for (const item of cartItems) {
            const itemTotal = Number(item.basePrice) * item.quantity;

            const [detailResult] = await db.query(
                `INSERT INTO order_details 
                 (order_id, product_id, quantity, selected_size, sweetness_level, ice_level, price_at_time, item_total, status, created_at) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'đang chờ', NOW())`,
                [finalOrderId, item.productId, item.quantity, item.size, item.sugar, item.ice, item.basePrice, itemTotal]
            );

            // BƯỚC 5: LƯU TOPPING CỦA MÓN VÀO BẢNG order_detail_toppings
            if (item.toppings && item.toppings.length > 0) {
                for (const top of item.toppings) {
                    await db.query(
                        `INSERT INTO order_detail_toppings (order_detail_id, topping_id, quantity, price_at_time) 
                         VALUES (?, ?, ?, ?)`,
                        [detailResult.insertId, top.id, 1, top.price]
                    );
                }
            }
        }

        // BƯỚC 6: CHUYỂN TRẠNG THÁI BÀN (Chỉ cập nhật nếu là bàn ngồi tại quán)
        if (!isTakeaway && realTableId) {
            await db.query("UPDATE tables SET status = 'đang dùng' WHERE id = ?", [realTableId]);
        }

        // Trả về kết quả kèm cờ isTakeaway để giao diện biết đường xử lý
        res.json({ success: true, orderId: finalOrderId, isTakeaway: isTakeaway });

    } catch (err) {
        console.error("Lỗi lưu đơn hàng:", err);
        res.status(500).json({ success: false, message: "Lỗi hệ thống" });
    }
});

// API LẤY TRẠNG THÁI ĐƠN HÀNG HIỆN TẠI CỦA BÀN
app.get('/api/current-order/:tableId', async (req, res) => {
    try {
        const tableId = req.params.tableId;
        
        // 1. Tìm hóa đơn đang mở của bàn (đang chờ hoặc đang phục vụ)
        const [orders] = await db.query(
            "SELECT id, total_amount, order_status FROM orders WHERE table_id = ? AND order_status IN ('đang chờ', 'đang phục vụ') ORDER BY created_at DESC LIMIT 1",
            [tableId]
        );

        if (orders.length === 0) {
            return res.json({ success: true, hasOrder: false });
        }

        const orderId = orders[0].id;

        // 2. Lấy chi tiết các món trong hóa đơn kèm tên món
        const [items] = await db.query(
            `SELECT od.id, p.name, od.quantity, od.selected_size, od.status, od.item_total 
             FROM order_details od 
             JOIN products p ON od.product_id = p.id 
             WHERE od.order_id = ?`,
            [orderId]
        );

        res.json({ success: true, hasOrder: true, order: orders[0], items: items });
    } catch (err) {
        console.error("Lỗi lấy đơn hàng:", err);
        res.status(500).json({ success: false, message: "Lỗi hệ thống" });
    }
});
// =========================================================
// TRANG XEM TẤT CẢ ĐƠN HÀNG ĐANG CHỜ CỦA KHÁCH THÊM PHẦN HIỂN THỊ MÃ QR MOMO 
// =========================================================
app.get('/view-order', async (req, res) => {
    try {
        const tableId = req.query.table;

        if (!tableId) {
            return res.send(
                '<h2 style="text-align:center; padding: 50px;">Mã bàn không hợp lệ!</h2>'
            );
        }

        const [tables] = await db.query(
            'SELECT id FROM tables WHERE id = ? OR table_number = ?',
            [tableId, tableId]
        );

        if (tables.length === 0) {
            return res.send(
                '<h2 style="text-align:center; padding: 50px;">Bàn không tồn tại!</h2>'
            );
        }

        const realTableId = tables[0].id;

        const [orders] = await db.query(
            `SELECT id, total_amount, order_status, payment_status, created_at
             FROM orders
             WHERE table_id = ?
               AND order_status IN ('đang chờ', 'đã phục vụ')
             ORDER BY id DESC`,
            [realTableId]
        );

        for (let i = 0; i < orders.length; i++) {
            const [items] = await db.query(
                `SELECT od.id, p.name, od.quantity, od.selected_size, od.status,
                        od.item_total, od.sweetness_level, od.ice_level
                 FROM order_details od
                 JOIN products p ON od.product_id = p.id
                 WHERE od.order_id = ?`,
                [orders[i].id]
            );

            for (let j = 0; j < items.length; j++) {
                const [toppings] = await db.query(
                    `SELECT t.name
                     FROM order_detail_toppings odt
                     JOIN toppings t ON odt.topping_id = t.id
                     WHERE odt.order_detail_id = ?`,
                    [items[j].id]
                );

                items[j].toppings = toppings.map(t => t.name);
            }

            orders[i].items = items;
        }

        const unpaidOrders = orders.filter(
            order => order.payment_status !== 'đã thanh toán'
        );

        const outstandingTotal = unpaidOrders.reduce(
            (sum, order) => sum + Number(order.total_amount || 0),
            0
        );

        const paymentRequested = unpaidOrders.some(
            order => order.payment_status === 'khách báo đã chuyển khoản'
        );

        res.render('vieworder', {
            tableId: tableId,

            // ĐÃ CHỈNH: chỉ gửi đơn chưa thanh toán sang giao diện khách
            orders: unpaidOrders,

            outstandingTotal: outstandingTotal,
            paymentRequested: paymentRequested
        });
    } catch (err) {
        console.error('Lỗi tải trang đơn hàng:', err);
        res.status(500).send('Lỗi hệ thống');
    }
});
    // Khách báo đã chuyển khoản MoMo để nhân viên kiểm tra
    app.post('/api/payment/request', async (req, res) => {
        try {
            const tableRef = String(req.body.tableId || '').trim();

            if (!tableRef) {
                return res.status(400).json({
                    success: false,
                    message: 'Thiếu mã bàn.'
                });
            }

            const [tables] = await db.query(
                'SELECT id FROM tables WHERE id = ? OR table_number = ?',
                [tableRef, tableRef]
            );

            if (tables.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Không tìm thấy bàn.'
                });
            }

            const [result] = await db.query(
                `UPDATE orders
                SET payment_status = 'khách báo đã chuyển khoản'
                WHERE table_id = ?
                AND payment_status = 'chưa thanh toán'
                AND order_status NOT IN ('đã xong', 'hủy')`,
                [tables[0].id]
            );

            if (result.affectedRows === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Không tìm thấy đơn chưa thanh toán.'
                });
            }

            res.json({ success: true });
        } catch (err) {
            console.error('Lỗi báo thanh toán:', err);
            res.status(500).json({
                success: false,
                message: 'Máy chủ không xử lý được yêu cầu thanh toán.'
            });
        }
    });
// =========================================================
// [DASHBOARD] LẤY DANH SÁCH ORDER ĐANG CHỜ CỦA 1 BÀN ĐỂ HIỂN THỊ POPUP
// =========================================================
// 1. LẤY DANH SÁCH ORDER ĐANG CHỜ/ĐÃ PHỤC VỤ CHO DASHBOARD
app.get('/api/dashboard/table-orders/:tableId', async (req, res) => {
    try {
        const tableId = req.params.tableId;
        const [orders] = await db.query(
            "SELECT id, total_amount, order_status, created_at FROM orders WHERE table_id = ? AND order_status IN ('đang chờ', 'đã phục vụ') ORDER BY id DESC",
            [tableId]
        );

        for (let i = 0; i < orders.length; i++) {
            // LẤY THÊM ĐƯỜNG VÀ ĐÁ
            const [items] = await db.query(
                `SELECT od.id, p.name, od.quantity, od.selected_size, od.status,
                        od.sweetness_level, od.ice_level
                 FROM order_details od 
                 JOIN products p ON od.product_id = p.id 
                 WHERE od.order_id = ?`,
                [orders[i].id]
            );
            
            // LẤY THÊM TOPPING
            for (let j = 0; j < items.length; j++) {
                const [toppings] = await db.query(
                    `SELECT t.name 
                     FROM order_detail_toppings odt 
                     JOIN toppings t ON odt.topping_id = t.id 
                     WHERE odt.order_detail_id = ?`,
                    [items[j].id]
                );
                items[j].toppings = toppings.map(t => t.name);
            }
            orders[i].items = items;
        }
        res.json({ success: true, orders: orders });
    } catch (err) {
        console.error(err); res.status(500).json({ success: false });
    }
});

// 2. CẬP NHẬT TRẠNG THÁI MÓN TỪ DASHBOARD
app.post('/api/dashboard/update-item-status', async (req, res) => {
    try {
        const { detailId, newStatus } = req.body;
        await db.query("UPDATE order_details SET status = ? WHERE id = ?", [newStatus, detailId]);
        res.json({ success: true, message: "Cập nhật thành công" });
    } catch (err) {
        console.error("Lỗi cập nhật trạng thái món:", err);
        res.status(500).json({ success: false, message: "Lỗi hệ thống" });
    }
});

// ==========================================
// API: XÓA HẲN MÓN KHỎI DATABASE KHI KHÁCH HỦY
// ==========================================
app.post('/api/cancel-item', async (req, res) => {
    try {
        const { detailId, orderId } = req.body;

        // 1. Lấy số tiền của món định xóa và table_id để xử lý hóa đơn
        const [items] = await db.query(
            'SELECT item_total, status FROM order_details WHERE id = ?', 
            [detailId]
        );

        if (items.length === 0) {
            return res.status(404).json({ success: false, message: "Không tìm thấy món ăn này" });
        }

        const item = items[0];

        // Chặn nếu bếp đã lỡ làm món (bảo vệ nghiệp vụ nhà hàng)
        if (item.status !== 'đang chờ') {
            return res.status(400).json({ success: false, message: "Món này đã được bếp chế biến, không thể hủy!" });
        }

        // Lấy table_id phòng trường hợp đây là món cuối cùng, xóa luôn cả đơn hàng
        const [orderInfo] = await db.query("SELECT table_id FROM orders WHERE id = ?", [orderId]);
        const realTableId = orderInfo[0]?.table_id;

        // 2. TIẾN HÀNH XÓA BẰNG LỆNH DELETE
        // Xóa topping đi kèm trước để tránh lỗi khóa ngoại (Foreign Key)
        await db.query("DELETE FROM order_detail_toppings WHERE order_detail_id = ?", [detailId]);
        
        // Xóa hẳn món ăn này khỏi bảng chi tiết
        await db.query("DELETE FROM order_details WHERE id = ?", [detailId]);

        // 3. TRỪ TIỀN HÓA ĐƠN TỔNG
        await db.query(
            "UPDATE orders SET total_amount = total_amount - ? WHERE id = ?", 
            [item.item_total, orderId]
        );

        // 4. KIỂM TRA XEM HÓA ĐƠN CÒN MÓN NÀO KHÔNG?
        const [remainingItems] = await db.query("SELECT id FROM order_details WHERE order_id = ?", [orderId]);
        
        if (remainingItems.length === 0) {
            // Nếu xóa món này xong mà đơn hàng trống trơn, ta chỉ xóa hóa đơn rỗng này đi cho sạch dữ liệu
            await db.query("DELETE FROM orders WHERE id = ?", [orderId]);
            
            // ĐÃ XÓA LỆNH TRẢ BÀN Ở ĐÂY.
            // Bàn vẫn đang giữ trạng thái "đang dùng" (đã mở) để khách có thể quét mã gọi món khác bình thường.
        }

        res.json({ success: true, message: "Đã xóa món ăn thành công khỏi hệ thống" });

    } catch (err) {
        console.error("Lỗi khi xóa món:", err);
        res.status(500).json({ success: false, message: "Lỗi hệ thống" });
    }
});

// ==========================================
// API 1: XỬ LÝ THÊM NHÂN VIÊN MỚI
// ==========================================
app.post('/admin/users/add', requireLogin, requireAdmin, async (req, res) => {
    try {
        const { username, full_name, role } = req.body;
        // Kiểm tra trùng tên tài khoản trong database
        const [existing] = await db.query('SELECT id FROM users WHERE username = ?', [username]);
        if (existing.length > 0) {
            return res.status(400).json({ success: false, message: 'Tên đăng nhập đã tồn tại!' });
        }
        // Thêm vào DB với mật khẩu thô mặc định là '123456'
        await db.query(
            `INSERT INTO users (username, password, full_name, role) VALUES (?, '123456', ?, ?)`,
            [username, full_name, role]
        );
        res.status(200).json({ success: true, message: 'Tạo tài khoản thành công' });
    } catch (error) {
        console.error("Lỗi thêm user:", error);
        res.status(500).json({ success: false, message: 'Lỗi server' });
    }
});

// ==========================================
// API 2: XỬ LÝ ĐỔI QUYỀN HẠN (STAFF <-> ADMIN)
// ==========================================
app.post('/admin/users/update-role/:id', requireLogin, requireAdmin, async (req, res) => {
    try {
        const userId = req.params.id;
        const { role } = req.body;
        // Cập nhật lại cột role dựa theo ID nhân viên
        await db.query('UPDATE users SET role = ? WHERE id = ?', [role, userId]);
        res.status(200).json({ success: true, message: 'Cập nhật quyền thành công' });
    } catch (error) {
        console.error("Lỗi cập nhật quyền:", error);
        res.status(500).json({ success: false, message: 'Lỗi server' });
    }
});

// ==========================================
// API 3: XỬ LÝ RESET MẬT KHẨU VỀ '123456'
// ==========================================
app.post('/admin/users/reset-password/:id', requireLogin, requireAdmin, async (req, res) => {
    try {
        const userId = req.params.id;
        // Đè mật khẩu cũ thành '123456'
        await db.query(`UPDATE users SET password = '123456' WHERE id = ?`, [userId]);
        res.status(200).json({ success: true, message: 'Reset mật khẩu thành công' });
    } catch (error) {
        console.error("Lỗi reset mật khẩu:", error);
        res.status(500).json({ success: false, message: 'Lỗi server' });
    }
});
// ==========================================
// API 4: ĐỔI MẬT KHẨU TÙY CHỌN THEO ID
// ==========================================
app.post('/admin/users/change-password/:id', requireLogin, requireAdmin, async (req, res) => {
    try {
        const userId = req.params.id;
        const { password } = req.body;
        // Thực thi cập nhật chuỗi mật khẩu thô mới do Admin nhập vào
        await db.query('UPDATE users SET password = ? WHERE id = ?', [password, userId]);
        res.status(200).json({ success: true, message: 'Đổi mật khẩu thành công' });
    } catch (error) {
        console.error("Lỗi đổi mật khẩu:", error);
        res.status(500).json({ success: false, message: 'Lỗi server' });
    }
});
// ==========================================
// API: KHÓA / MỞ KHÓA TÀI KHOẢN (SOFT DELETE)
// ==========================================
app.post('/admin/users/toggle-status/:id', requireLogin, requireAdmin, async (req, res) => {
    try {
        const userId = req.params.id;
        const { is_active } = req.body;

        // Chống tình trạng Admin tự tay khóa luôn tài khoản đang đăng nhập của chính mình
        if (req.session.username === userId || req.session.userId === userId) {
             return res.status(403).json({ success: false, message: 'Không thể tự khóa tài khoản của chính mình!' });
        }

        await db.query('UPDATE users SET is_active = ? WHERE id = ?', [is_active, userId]);
        res.status(200).json({ success: true, message: 'Cập nhật trạng thái thành công' });
    } catch (error) {
        console.error("Lỗi cập nhật trạng thái:", error);
        res.status(500).json({ success: false, message: 'Lỗi server' });
    }
});
// API để admin/nhân viên lấy danh sách bàn báo đã chuyển khoản
app.get('/admin/api/payment-requests', requireLogin, async (req, res) => {
    try {
        const [requests] = await db.query(`
            SELECT
                t.id AS table_id,
                t.table_number,
                GROUP_CONCAT(o.id ORDER BY o.id) AS order_ids,
                SUM(o.total_amount) AS total_amount
            FROM orders o
            JOIN tables t ON t.id = o.table_id
            WHERE o.payment_status = 'khách báo đã chuyển khoản'
              AND o.order_status NOT IN ('đã xong', 'hủy')
            GROUP BY t.id, t.table_number
            ORDER BY t.table_number
        `);

        res.json({ success: true, requests });
    } catch (err) {
        console.error('Lỗi lấy yêu cầu thanh toán:', err);
        res.status(500).json({
            success: false,
            message: 'Không lấy được danh sách yêu cầu thanh toán.'
        });
    }
});
