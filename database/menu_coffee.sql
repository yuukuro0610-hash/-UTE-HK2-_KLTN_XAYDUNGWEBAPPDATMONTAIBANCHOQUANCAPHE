-- MySQL dump 10.13  Distrib 8.0.45, for Win64 (x86_64)
--
-- Host: localhost    Database: menu_coffee
-- ------------------------------------------------------
-- Server version	8.0.45

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categories`
--

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES (1,'TRÀ SỮA'),(2,'THỨC UỐNG SỨC KHỎE'),(3,'CÀ PHÊ'),(4,'MÓN ĂN VẶT'),(5,'THỨC UỐNG ĐẶC BIỆT');
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_detail_toppings`
--

DROP TABLE IF EXISTS `order_detail_toppings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_detail_toppings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_detail_id` int DEFAULT NULL,
  `topping_id` int DEFAULT NULL,
  `quantity` int DEFAULT '1',
  `price_at_time` int NOT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_odt_orderdetail` (`order_detail_id`),
  KEY `fk_odt_topping` (`topping_id`),
  CONSTRAINT `fk_odt_orderdetail` FOREIGN KEY (`order_detail_id`) REFERENCES `order_details` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_odt_topping` FOREIGN KEY (`topping_id`) REFERENCES `toppings` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_detail_toppings`
--

LOCK TABLES `order_detail_toppings` WRITE;
/*!40000 ALTER TABLE `order_detail_toppings` DISABLE KEYS */;
/*!40000 ALTER TABLE `order_detail_toppings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `order_details`
--

DROP TABLE IF EXISTS `order_details`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `order_details` (
  `id` int NOT NULL AUTO_INCREMENT,
  `order_id` int NOT NULL,
  `product_id` int NOT NULL,
  `quantity` int DEFAULT '1',
  `selected_size` enum('S','M','L','N/A') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'N/A',
  `sweetness_level` enum('0%','25%','50%','75%','100%') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT '100%',
  `ice_level` enum('không đá','ít đá','vừa','nhiều đá') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'vừa',
  `price_at_time` int NOT NULL DEFAULT '0',
  `item_total` int DEFAULT '0',
  `status` enum('đang chờ','đang chế biến','đang phục vụ','đã phục vụ','hoàn thành','đã xong','hủy') COLLATE utf8mb4_unicode_ci DEFAULT 'đang chờ',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_orderdetails_order` (`order_id`),
  KEY `fk_orderdetails_product` (`product_id`),
  CONSTRAINT `fk_orderdetails_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_orderdetails_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `order_details`
--

LOCK TABLES `order_details` WRITE;
/*!40000 ALTER TABLE `order_details` DISABLE KEYS */;
INSERT INTO `order_details` VALUES (1,1,1,1,'M','100%','vừa',35000,35000,'đã xong','2026-06-19 11:05:29'),(2,1,2,1,'M','100%','vừa',48000,48000,'đã xong','2026-06-19 11:05:45'),(3,1,3,1,'M','100%','vừa',44000,44000,'đã xong','2026-06-19 11:06:08'),(5,1,3,1,'M','100%','vừa',44000,44000,'đã xong','2026-06-23 15:40:33'),(6,2,3,1,'M','100%','vừa',44000,44000,'đã xong','2026-06-23 15:44:27'),(13,8,1,1,'M','100%','vừa',35000,35000,'đã xong','2026-08-13 11:34:41'),(16,10,5,1,'M','100%','vừa',39000,39000,'đang chờ','2026-11-07 08:23:36');
/*!40000 ALTER TABLE `order_details` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `orders`
--

DROP TABLE IF EXISTS `orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `orders` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int DEFAULT NULL,
  `table_id` int DEFAULT NULL,
  `total_amount` int DEFAULT '0',
  `payment_method` enum('tiền mặt','mã QR') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'tiền mặt',
  `payment_status` enum('chưa thanh toán','đã thanh toán') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'chưa thanh toán',
  `customer_paid` int DEFAULT '0',
  `change_amount` int DEFAULT '0',
  `order_status` enum('đang chờ','đã phục vụ','hoàn thành','đã xong','hủy') COLLATE utf8mb4_unicode_ci DEFAULT 'đang chờ',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_orders_user` (`user_id`),
  KEY `fk_orders_table` (`table_id`),
  CONSTRAINT `fk_orders_table` FOREIGN KEY (`table_id`) REFERENCES `tables` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_orders_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `orders`
--

LOCK TABLES `orders` WRITE;
/*!40000 ALTER TABLE `orders` DISABLE KEYS */;
INSERT INTO `orders` VALUES (1,NULL,1,127000,'tiền mặt','đã thanh toán',0,0,'đã xong','2026-06-19 11:05:29','2026-06-23 15:43:08'),(2,NULL,1,44000,'tiền mặt','đã thanh toán',0,0,'đã xong','2026-06-23 15:44:27','2026-06-23 15:44:43'),(8,NULL,1,35000,'tiền mặt','đã thanh toán',0,0,'đã xong','2026-08-13 11:34:41','2026-08-13 11:35:15'),(10,NULL,NULL,39000,'tiền mặt','chưa thanh toán',0,0,'đang chờ','2026-11-07 08:23:36','2026-11-07 08:23:36');
/*!40000 ALTER TABLE `orders` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_reviews`
--

DROP TABLE IF EXISTS `product_reviews`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_reviews` (
  `id` int NOT NULL AUTO_INCREMENT,
  `product_id` int NOT NULL,
  `order_id` int DEFAULT NULL,
  `rating` int NOT NULL,
  `comment` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_review_product` (`product_id`),
  KEY `fk_review_order` (`order_id`),
  CONSTRAINT `fk_review_order` FOREIGN KEY (`order_id`) REFERENCES `orders` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_review_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_reviews`
--

LOCK TABLES `product_reviews` WRITE;
/*!40000 ALTER TABLE `product_reviews` DISABLE KEYS */;
INSERT INTO `product_reviews` VALUES (1,1,1,5,'Rất ngon','2026-05-13 12:35:27'),(2,8,1,4,'Đậm vị','2026-05-13 12:35:27'),(3,14,2,5,'Sẽ mua lại','2026-05-13 12:35:27'),(4,19,2,4,'Bánh ngon','2026-05-13 12:35:27'),(5,1,NULL,5,'Ngon','2026-05-14 17:50:19'),(6,1,NULL,4,'Ổn','2026-05-14 17:50:19'),(7,2,NULL,5,'Rất ngon','2026-05-14 17:50:19'),(8,3,NULL,4,'Đậm vị','2026-05-14 17:50:19'),(9,14,NULL,5,'Best seller','2026-05-14 17:50:19');
/*!40000 ALTER TABLE `product_reviews` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product_sizes`
--

DROP TABLE IF EXISTS `product_sizes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_sizes` (
  `id` int NOT NULL AUTO_INCREMENT,
  `product_id` int NOT NULL,
  `size_name` enum('S','M','L') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `price` int NOT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_productsizes_product` (`product_id`),
  CONSTRAINT `fk_productsizes_product` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product_sizes`
--

LOCK TABLES `product_sizes` WRITE;
/*!40000 ALTER TABLE `product_sizes` DISABLE KEYS */;
INSERT INTO `product_sizes` VALUES (1,1,'S',30000),(2,1,'M',35000),(3,1,'L',47000),(4,2,'S',43000),(5,2,'M',48000),(6,2,'L',60000),(7,3,'S',39000),(8,3,'M',44000),(9,3,'L',58000);
/*!40000 ALTER TABLE `product_sizes` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `products`
--

DROP TABLE IF EXISTS `products`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `products` (
  `id` int NOT NULL AUTO_INCREMENT,
  `category_id` int DEFAULT NULL,
  `name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `price_s` int DEFAULT NULL,
  `price_m` int DEFAULT '0',
  `price_l` int DEFAULT NULL,
  `image_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'default_product.png',
  `is_available` tinyint(1) DEFAULT '1',
  PRIMARY KEY (`id`),
  KEY `category_id` (`category_id`),
  CONSTRAINT `products_ibfk_1` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=30 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `products`
--

LOCK TABLES `products` WRITE;
/*!40000 ALTER TABLE `products` DISABLE KEYS */;
INSERT INTO `products` VALUES (1,1,'Trà sữa',30000,35000,47000,'tra_sua.png',1),(2,1,'Trà sữa Trân châu tươi',43000,48000,60000,'ts_tranchau.png',1),(3,1,'Trà sữa Olong',39000,44000,58000,'ts_olong.png',1),(4,2,'Trà sữa Kem mật thốt nốt',43000,48000,60000,'ts_kem_thotnot.png',1),(5,2,'Đá me hạt đác',34000,39000,49000,'da_me.png',1),(6,2,'Trà dừa tươi',41000,46000,58000,'tra_dua.png',1),(7,2,'Xoài dừa đá xay',49000,54000,65000,'xoai_dua.png',1),(8,3,'Cà phê đen',27000,32000,42000,'cafe_den.png',1),(9,3,'Bạc xỉu',32000,37000,47000,'bac_xiu.png',1),(10,3,'Cà phê sữa',32000,37000,47000,'cafe_sua.png',1),(11,3,'Cà phê Latte',38000,43000,53000,'cafe_latte.png',1),(12,5,'Sữa tươi đường đen trân châu tươi',43000,48000,58000,'sua_tuoi_duong_den.png',1),(13,5,'Rau má đậu xanh',30000,35000,45000,'rau_ma.png',1),(14,5,'Trà xanh Latte',49000,54000,73000,'matcha_latte.png',1),(15,3,'Cà phê muối',25000,30000,40000,'cafe_muoi.png',1),(16,3,'Cà phê đen',20000,25000,35000,'cafe_den.png',1),(17,4,'Khô gà lá chanh',35000,35000,35000,'kho_ga.png',1),(18,4,'Đậu phộng',5000,5000,5000,'dau_phong.png',1),(19,4,'Bánh Flan',14000,14000,14000,'banh_flan.png',1),(20,4,'Bánh phô mai tươi',65000,65000,65000,'banh_phomai.png',1),(21,4,'Bánh Tiramisu',35000,35000,35000,'tiramisu.png',1);
/*!40000 ALTER TABLE `products` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Temporary view structure for view `revenue_statistics`
--

DROP TABLE IF EXISTS `revenue_statistics`;
/*!50001 DROP VIEW IF EXISTS `revenue_statistics`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `revenue_statistics` AS SELECT 
 1 AS `order_date`,
 1 AS `total_revenue`,
 1 AS `total_orders`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `tables`
--

DROP TABLE IF EXISTS `tables`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tables` (
  `id` int NOT NULL AUTO_INCREMENT,
  `table_number` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `qr_code_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` enum('trống','đang dùng') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'trống',
  PRIMARY KEY (`id`),
  UNIQUE KEY `table_number` (`table_number`)
) ENGINE=InnoDB AUTO_INCREMENT=1000 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tables`
--

LOCK TABLES `tables` WRITE;
/*!40000 ALTER TABLE `tables` DISABLE KEYS */;
INSERT INTO `tables` VALUES (1,'1',NULL,'đang dùng'),(2,'2',NULL,'trống'),(3,'3',NULL,'trống'),(4,'4',NULL,'trống'),(5,'5',NULL,'trống'),(6,'6',NULL,'trống'),(7,'7',NULL,'trống'),(8,'8',NULL,'trống'),(9,'9',NULL,'trống'),(10,'10',NULL,'trống'),(11,'11',NULL,'trống'),(12,'12',NULL,'trống'),(13,'13',NULL,'trống'),(14,'14',NULL,'trống');
/*!40000 ALTER TABLE `tables` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Temporary view structure for view `top_products`
--

DROP TABLE IF EXISTS `top_products`;
/*!50001 DROP VIEW IF EXISTS `top_products`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `top_products` AS SELECT 
 1 AS `id`,
 1 AS `name`,
 1 AS `total_sold`*/;
SET character_set_client = @saved_cs_client;

--
-- Table structure for table `toppings`
--

DROP TABLE IF EXISTS `toppings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `toppings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `price` int NOT NULL,
  `is_available` tinyint(1) DEFAULT '1',
  `image_url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'default_topping.png',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `toppings`
--

LOCK TABLES `toppings` WRITE;
/*!40000 ALTER TABLE `toppings` DISABLE KEYS */;
INSERT INTO `toppings` VALUES (1,'Long châu phô mai',13000,1,'long_chau_pho_mai.png'),(2,'Trân châu tươi',13000,1,'tran_chau_tuoi.png'),(3,'Bánh Flan',14000,1,'banh_flan.png'),(4,'Thạch phô mai',13000,1,'thach_pho_mai.png'),(5,'Bông kem',14000,1,'bong_kem.png'),(6,'Hạnh nhân',12000,1,'hanh_nhan.png'),(7,'Nho khô',11000,1,'nho_kho.png'),(8,'Socola chip',12000,1,'socola_chip.png'),(9,'Sốt Socola',12000,1,'sot_socola.png'),(10,'Kem mật thốt nốt',17000,1,'kem_mat_thot_not.png'),(11,'Hạt sen tươi',13000,1,'hat_sen_tuoi.png'),(12,'Đào miếng',17000,1,'dao_mieng.png'),(13,'Đậu phộng',5000,1,'dau_phong.png');
/*!40000 ALTER TABLE `toppings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `password` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `full_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `role` enum('admin','staff','kitchen') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT 'staff',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `is_active` tinyint(1) DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'admin','admin123','Quản lý Tổng','admin','2026-04-25 05:25:17',1),(2,'staff01','123456','Nguyễn Nhân Viên','staff','2026-04-25 05:25:17',1);
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Final view structure for view `revenue_statistics`
--

/*!50001 DROP VIEW IF EXISTS `revenue_statistics`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `revenue_statistics` AS select cast(`orders`.`created_at` as date) AS `order_date`,sum(`orders`.`total_amount`) AS `total_revenue`,count(`orders`.`id`) AS `total_orders` from `orders` group by cast(`orders`.`created_at` as date) order by `order_date` desc */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;

--
-- Final view structure for view `top_products`
--

/*!50001 DROP VIEW IF EXISTS `top_products`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`root`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `top_products` AS select `p`.`id` AS `id`,`p`.`name` AS `name`,sum(`od`.`quantity`) AS `total_sold` from (`order_details` `od` join `products` `p` on((`od`.`product_id` = `p`.`id`))) group by `p`.`id`,`p`.`name` order by `total_sold` desc */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-22 11:43:04
