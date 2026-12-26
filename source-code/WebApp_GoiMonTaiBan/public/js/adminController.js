const db = require("../models/db");
const moment = require("moment");

exports.dashboard = async (req, res) => {
    try {
        // Lấy ngày từ query hoặc mặc định 7 ngày qua
        const startDate = req.query.start || moment().subtract(6, 'days').format('YYYY-MM-DD');
        const endDate = req.query.end || moment().format('YYYY-MM-DD');

        // 1. Lấy tổng quan doanh thu
        const [overallStats] = await db.query(`
            SELECT SUM(total_amount) AS totalRevenue, COUNT(id) AS totalOrders
            FROM orders 
            WHERE DATE(created_at) BETWEEN ? AND ? AND payment_status = 'đã thanh toán'
        `, [startDate, endDate]);

        // 2. Thống kê phương thức thanh toán
        const [payments] = await db.query(`
            SELECT payment_method, SUM(total_amount) as total, COUNT(*) as count
            FROM orders 
            WHERE DATE(created_at) BETWEEN ? AND ? AND payment_status = 'đã thanh toán'
            GROUP BY payment_method
        `, [startDate, endDate]);

        // 3. Top 5 sản phẩm
        const [topProducts] = await db.query(`
            SELECT p.name, SUM(od.quantity) AS sold_count, IFNULL(AVG(pr.rating), 5) AS avg_rating, SUM(od.item_total) AS total_revenue
            FROM order_details od
            JOIN products p ON od.product_id = p.id
            JOIN orders o ON od.order_id = o.id
            LEFT JOIN product_reviews pr ON p.id = pr.product_id
            WHERE o.payment_status = 'đã thanh toán' AND DATE(o.created_at) BETWEEN ? AND ?
            GROUP BY p.id ORDER BY sold_count DESC LIMIT 5
        `, [startDate, endDate]);

        // 4. Dữ liệu biểu đồ (QUAN TRỌNG)
        const [chartRows] = await db.query(`
            SELECT DATE(created_at) AS date, SUM(total_amount) AS revenue
            FROM orders 
            WHERE DATE(created_at) BETWEEN ? AND ? AND payment_status = 'đã thanh toán'
            GROUP BY DATE(created_at)
        `, [startDate, endDate]);

        const labels = [];
        const revenues = [];
        let curr = moment(startDate);

        while (curr <= moment(endDate)) {
            const dateStr = curr.format('YYYY-MM-DD');
            labels.push(curr.format('DD/MM'));
            
            // Tìm dữ liệu của ngày curr trong kết quả SQL
            const found = chartRows.find(d => moment(d.date).format('YYYY-MM-DD') === dateStr);
            // Ép kiểu Number để Chart.js không nhận mảng rỗng hoặc string
            revenues.push(found ? Number(found.revenue) : 0);
            
            curr.add(1, 'days');
        }

        res.render("main_app", {
            currentTab: 'dashboard',
            tabTitle: 'Thống kê doanh thu',
            data: {
                filters: { startDate, endDate },
                stats: {
                    totalRevenue: overallStats[0].totalRevenue || 0,
                    totalOrders: overallStats[0].totalOrders || 0,
                    payments,
                    topProducts,
                    chart: { labels, revenues }
                }
            }
        });
    } catch (err) {
        console.error(err);
        res.status(500).send("Lỗi xử lý dữ liệu Dashboard");
    }
};