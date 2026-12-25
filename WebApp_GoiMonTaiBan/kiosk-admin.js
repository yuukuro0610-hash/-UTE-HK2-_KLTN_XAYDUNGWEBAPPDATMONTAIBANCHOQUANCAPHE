const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const crypto = require('crypto');

// Tạo link thanh toán VNPAY (sandbox) đã ký HMAC SHA512
function vnpayUrl(txn, total, returnUrl) {
    const time = ms => new Date(ms + 7 * 3600e3).toISOString().replace(/\D/g, '').slice(0, 14); // giờ VN
    const data = {
        vnp_Version: '2.1.0', vnp_Command: 'pay', vnp_TmnCode: process.env.VNP_TMN_CODE,
        vnp_Amount: total * 100, vnp_CurrCode: 'VND', vnp_TxnRef: txn,
        vnp_OrderInfo: 'Thanh toan don hang ' + txn, vnp_OrderType: 'other',
        vnp_Locale: 'vn', vnp_ReturnUrl: returnUrl, vnp_IpAddr: '127.0.0.1',
        vnp_CreateDate: time(Date.now()), vnp_ExpireDate: time(Date.now() + 5 * 60e3)
    };
    const query = new URLSearchParams(Object.keys(data).sort().map(k => [k, data[k]])).toString();
    const hash = crypto.createHmac('sha512', process.env.VNP_HASH_SECRET).update(query).digest('hex');
    return `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?${query}&vnp_SecureHash=${hash}`;
}
const FILE = path.join(__dirname, 'kiosk-state.json');

module.exports = (app, db, requireLogin) => {
    // Lưu trạng thái ra file để khởi động lại server vẫn giữ nguyên
    let open = true;
    try { open = JSON.parse(fs.readFileSync(FILE)).open; } catch {}

    const closedPage = `<meta charset="utf-8"><meta http-equiv="refresh" content="10">
        <body style="font-family:sans-serif;text-align:center;padding-top:30vh">
        <h1>Kiosk đang tạm ngưng</h1><p>Quý khách vui lòng đặt món tại quầy.</p></body>`;

    // Chặn khi kiosk tắt (phải đăng ký TRƯỚC các route kiosk trong server.js)
    app.use(['/kiosk', '/kiosk-order'], (req, res, next) =>
        open ? next() : res.send(closedPage));
    app.use('/api/place-order', (req, res, next) => {
        const takeaway = ['takeaway', 'Mang về'].includes(req.body.tableId);
        if (!open && takeaway) return res.status(403).json({ success: false, message: 'Kiosk đang tạm ngưng' });
        next();
    });

    // ===== Thanh toán QR giả lập: trả tiền xong mới lưu đơn =====
    const pending = new Map();

    app.post('/api/kiosk/pay/create', async (req, res) => {
        if (!open) return res.status(403).json({ message: 'Kiosk đang tạm ngưng' });
        try {
            const items = [];
            let total = 0;
            for (const c of req.body.cartItems || []) {
                const [[p]] = await db.query('SELECT * FROM products WHERE id = ? AND is_available = 1', [c.productId]);
                const quantity = parseInt(c.quantity);
                if (!p || !(quantity > 0)) return res.status(400).json({ message: 'Món không còn bán' });
                const toppings = [];
                for (const t of (c.toppings || []).slice(0, 4)) {
                    const [[top]] = await db.query('SELECT id, price FROM toppings WHERE id = ? AND is_available = 1', [t.id]);
                    if (top) toppings.push(top);
                }
                // Tính giá từ database, không tin giá trình duyệt gửi lên
                const sizePrice = { S: p.price_s, M: p.price_m, L: p.price_l }[c.size] || p.price_m;
                const price = sizePrice + toppings.reduce((s, t) => s + t.price, 0);
                total += price * quantity;
                items.push({ ...c, quantity, price, toppings });
            }
            if (!items.length) return res.status(400).json({ message: 'Giỏ hàng rỗng' });

            const txn = 'KIOSK' + Date.now();
            pending.set(txn, { items, total });
            setTimeout(() => pending.delete(txn), 5 * 60 * 1000); // mã hết hạn sau 5 phút
            if (!process.env.VNP_TMN_CODE || !process.env.VNP_HASH_SECRET) {
                return res.status(500).json({ message: 'Chưa khai báo VNP_TMN_CODE, VNP_HASH_SECRET trong .env' });
            }
            const link = vnpayUrl(txn, total, `${req.protocol}://${req.get('host')}/vnpay-return`);
            const qr = await QRCode.toDataURL(link, { width: 600, errorCorrectionLevel: 'H' });
            res.json({ txn, total, qr });
        } catch (err) {
            console.error('Lỗi tạo mã QR:', err);
            res.status(500).json({ message: 'Lỗi hệ thống' });
        }
    });

    app.post('/api/kiosk/pay/confirm', async (req, res) => {
        const order = pending.get(req.body.txn);
        if (!open || !order) return res.status(400).json({ message: 'Mã đã hết hạn hoặc kiosk đang tắt' });
        pending.delete(req.body.txn); // chặn bấm 2 lần tạo 2 đơn
        try {
            const [result] = await db.query(
                `INSERT INTO orders (table_id, total_amount, payment_method, payment_status, order_status, customer_paid)
                 VALUES (NULL, ?, 'mã QR', 'đã thanh toán', 'đang chờ', ?)`, [order.total, order.total]);
            for (const i of order.items) {
                const [d] = await db.query(
                    `INSERT INTO order_details (order_id, product_id, quantity, selected_size, sweetness_level, ice_level, price_at_time, item_total)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [result.insertId, i.productId, i.quantity, i.size, i.sugar, i.ice, i.price, i.price * i.quantity]);
                for (const t of i.toppings) {
                    await db.query('INSERT INTO order_detail_toppings (order_detail_id, topping_id, quantity, price_at_time) VALUES (?, ?, 1, ?)',
                        [d.insertId, t.id, t.price]);
                }
            }
            res.json({ orderId: result.insertId });
        } catch (err) {
            console.error('Lỗi lưu đơn đã thanh toán:', err);
            res.status(500).json({ message: 'Lỗi lưu đơn, vui lòng báo nhân viên' });
        }
    });

    // Trang VNPAY chuyển về trên điện thoại; đơn vẫn chờ nút xác nhận ở kiosk
    app.get('/vnpay-return', (req, res) =>
        res.send('<meta charset="utf-8"><h2>Vui lòng quay lại màn hình đặt món để xác nhận đã thanh toán.</h2>'));

    // QR VNPAY cho khách tại bàn: số tiền = tổng các đơn chưa thanh toán
    app.get('/api/table-vnpay', async (req, res) => {
        try {
            if (!process.env.VNP_TMN_CODE || !process.env.VNP_HASH_SECRET) {
                return res.status(500).json({ message: 'Quán chưa cấu hình VNPAY' });
            }
            const ref = String(req.query.table || '');
            const [[row]] = await db.query(`
                SELECT t.id, SUM(o.total_amount) AS total
                FROM tables t JOIN orders o ON o.table_id = t.id
                WHERE (t.id = ? OR t.table_number = ?)
                  AND o.order_status IN ('đang chờ', 'đã phục vụ') AND o.payment_status != 'đã thanh toán'
                GROUP BY t.id LIMIT 1`, [ref, ref]);
            const total = Number(row?.total || 0);
            if (total <= 0) return res.status(400).json({ message: 'Không có đơn cần thanh toán' });

            const link = vnpayUrl(`BAN${row.id}T${Date.now()}`, total, `${req.protocol}://${req.get('host')}/vnpay-return`);
            const qr = await QRCode.toDataURL(link, { width: 600, errorCorrectionLevel: 'H' });
            res.json({ qr, link, total });
        } catch (err) {
            console.error('Lỗi tạo QR tại bàn:', err);
            res.status(500).json({ message: 'Không tạo được mã QR' });
        }
    });

    // ===== Báo đã thanh toán: nhớ trong server, không sửa database =====
    // Đăng ký trước nên được dùng thay cho 2 route cùng tên trong server.js
    const reported = new Set(); // id các đơn khách đã báo

    app.post('/api/payment/request', async (req, res) => {
        try {
            const ref = String(req.body.tableId || '');
            const [rows] = await db.query(`
                SELECT o.id FROM orders o JOIN tables t ON t.id = o.table_id
                WHERE (t.id = ? OR t.table_number = ?)
                  AND o.payment_status = 'chưa thanh toán' AND o.order_status NOT IN ('đã xong', 'hủy')`, [ref, ref]);
            if (!rows.length) return res.status(400).json({ success: false, message: 'Không tìm thấy đơn chưa thanh toán.' });
            rows.forEach(r => reported.add(r.id));
            res.json({ success: true });
        } catch (err) {
            console.error('Lỗi báo thanh toán:', err);
            res.status(500).json({ success: false, message: 'Lỗi hệ thống' });
        }
    });

    app.get('/admin/api/payment-requests', requireLogin, async (req, res) => {
        if (!reported.size) return res.json({ success: true, requests: [] });
        try {
            const [requests] = await db.query(`
                SELECT t.id AS table_id, t.table_number,
                       GROUP_CONCAT(o.id ORDER BY o.id) AS order_ids, SUM(o.total_amount) AS total_amount
                FROM orders o JOIN tables t ON t.id = o.table_id
                WHERE o.id IN (?) AND o.payment_status != 'đã thanh toán' AND o.order_status NOT IN ('đã xong', 'hủy')
                GROUP BY t.id, t.table_number ORDER BY t.table_number`, [[...reported]]);
            res.json({ success: true, requests });
        } catch (err) {
            console.error('Lỗi lấy yêu cầu thanh toán:', err);
            res.status(500).json({ success: false });
        }
    });

    app.get('/api/kiosk-status', (req, res) => res.json({ open }));
    app.post('/admin/kiosk/toggle', requireLogin, (req, res) => {
        open = !!req.body.open;
        fs.writeFileSync(FILE, JSON.stringify({ open }));
        res.json({ open });
    });

    app.get('/admin/kiosk/orders', requireLogin, async (req, res) => {
        try {
            const [rows] = await db.query(`
                SELECT o.id, o.total_amount, o.order_status, o.payment_status,
                       d.id AS detail_id, p.name, d.quantity, d.selected_size AS size,
                       d.sweetness_level AS sugar, d.ice_level AS ice,
                       (SELECT GROUP_CONCAT(t.name SEPARATOR ', ')
                          FROM order_detail_toppings x JOIN toppings t ON t.id = x.topping_id
                         WHERE x.order_detail_id = d.id) AS toppings
                FROM orders o
                JOIN order_details d ON d.order_id = o.id
                JOIN products p ON p.id = d.product_id
                WHERE o.table_id IS NULL AND o.order_status != 'hủy'
                  AND (o.order_status = 'đang chờ' OR o.payment_status != 'đã thanh toán')
                ORDER BY o.id, d.id`);
            const orders = new Map();
            rows.forEach(r => {
                if (!orders.has(r.id)) orders.set(r.id, { id: r.id, total: r.total_amount, status: r.order_status, paid: r.payment_status === 'đã thanh toán', items: [] });
                orders.get(r.id).items.push(r);
            });
            res.json({ open, orders: [...orders.values()] });
        } catch (err) {
            console.error('Lỗi tải đơn kiosk:', err);
            res.status(500).json({ message: 'Lỗi hệ thống' });
        }
    });

    app.post('/admin/kiosk/orders/:id/:action', requireLogin, async (req, res) => {
        const sql = {
            done: ["UPDATE orders SET order_status = 'đã xong' WHERE id = ? AND table_id IS NULL",
                   "UPDATE order_details d JOIN orders o ON o.id = d.order_id SET d.status = 'đã xong' WHERE o.id = ? AND o.table_id IS NULL"],
            paid: ["UPDATE orders SET payment_status = 'đã thanh toán' WHERE id = ? AND table_id IS NULL"]
        }[req.params.action];
        if (!sql) return res.sendStatus(404);
        try {
            for (const q of sql) await db.query(q, [req.params.id]);
            res.json({ success: true });
        } catch (err) {
            console.error('Lỗi cập nhật đơn kiosk:', err);
            res.status(500).json({ success: false });
        }
    });
};