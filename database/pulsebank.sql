-- MariaDB dump 10.19  Distrib 10.4.32-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: pulsebank
-- ------------------------------------------------------
-- Server version	10.4.32-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `pulsebank`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `pulsebank` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */;

USE `pulsebank`;

--
-- Table structure for table `accounts`
--

DROP TABLE IF EXISTS `accounts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `accounts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `account_number` char(12) NOT NULL,
  `nickname` varchar(50) DEFAULT NULL,
  `type` enum('SAVINGS','CHECKING') NOT NULL DEFAULT 'SAVINGS',
  `balance` decimal(15,2) NOT NULL DEFAULT 0.00,
  `currency` char(3) NOT NULL DEFAULT 'PHP',
  `status` enum('ACTIVE','FROZEN','CLOSED') NOT NULL DEFAULT 'ACTIVE',
  `status_reason` varchar(255) DEFAULT NULL,
  `user_id` int(11) NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT current_timestamp(6),
  `updated_at` datetime(6) NOT NULL DEFAULT current_timestamp(6) ON UPDATE current_timestamp(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `IDX_ffd1ae96513bfb2c6eada0f7d3` (`account_number`),
  KEY `IDX_ecd806309a44545de35344424e` (`status`),
  KEY `FK_3000dad1da61b29953f07476324` (`user_id`),
  CONSTRAINT `FK_3000dad1da61b29953f07476324` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON UPDATE NO ACTION
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `accounts`
--

LOCK TABLES `accounts` WRITE;
/*!40000 ALTER TABLE `accounts` DISABLE KEYS */;
INSERT INTO `accounts` (`id`, `account_number`, `nickname`, `type`, `balance`, `currency`, `status`, `status_reason`, `user_id`, `created_at`, `updated_at`) VALUES (1,'100100000001','Main Savings','SAVINGS',125000.00,'PHP','ACTIVE',NULL,3,'2026-08-29 13:12:41.869000','2026-08-29 13:12:41.869000'),(2,'100100000002','Bills','CHECKING',15000.00,'PHP','ACTIVE',NULL,3,'2026-08-29 13:12:41.869000','2026-08-29 13:12:41.869000'),(3,'100100000003',NULL,'SAVINGS',80000.00,'PHP','ACTIVE',NULL,4,'2026-08-29 13:12:41.869000','2026-08-29 13:12:41.869000');
/*!40000 ALTER TABLE `accounts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `fraud_alerts`
--

DROP TABLE IF EXISTS `fraud_alerts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `fraud_alerts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `transaction_id` int(11) NOT NULL,
  `rule_code` varchar(40) NOT NULL,
  `risk_score` tinyint(3) unsigned NOT NULL,
  `reason` varchar(500) NOT NULL,
  `status` enum('OPEN','CLEARED','CONFIRMED') NOT NULL DEFAULT 'OPEN',
  `reviewed_by_id` int(11) DEFAULT NULL,
  `review_note` varchar(255) DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT current_timestamp(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `IDX_50f36ef831e70c30b6e14f47d8` (`transaction_id`),
  UNIQUE KEY `REL_50f36ef831e70c30b6e14f47d8` (`transaction_id`),
  KEY `IDX_9f845d48366aed9484803a0f4c` (`rule_code`),
  KEY `IDX_304d96767ebd6c158fa98a5766` (`status`),
  KEY `FK_03061bbabffe2f956ee6ae52ec4` (`reviewed_by_id`),
  CONSTRAINT `FK_03061bbabffe2f956ee6ae52ec4` FOREIGN KEY (`reviewed_by_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `FK_50f36ef831e70c30b6e14f47d8f` FOREIGN KEY (`transaction_id`) REFERENCES `transactions` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `fraud_alerts`
--

LOCK TABLES `fraud_alerts` WRITE;
/*!40000 ALTER TABLE `fraud_alerts` DISABLE KEYS */;
INSERT INTO `fraud_alerts` (`id`, `transaction_id`, `rule_code`, `risk_score`, `reason`, `status`, `reviewed_by_id`, `review_note`, `reviewed_at`, `created_at`) VALUES (1,5,'LARGE_AMOUNT',60,'Amount 55000.00 is at or above the PHP 50,000 threshold','OPEN',NULL,NULL,NULL,'2026-11-27 13:12:41.862667');
/*!40000 ALTER TABLE `fraud_alerts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `loans`
--

DROP TABLE IF EXISTS `loans`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `loans` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `disbursement_account_id` int(11) NOT NULL,
  `principal` decimal(15,2) NOT NULL,
  `interest_rate` decimal(5,2) NOT NULL,
  `term_months` smallint(5) unsigned NOT NULL,
  `monthly_amortization` decimal(15,2) NOT NULL,
  `purpose` varchar(255) NOT NULL,
  `status` enum('PENDING','APPROVED','REJECTED','DISBURSED') NOT NULL DEFAULT 'PENDING',
  `reviewed_by_id` int(11) DEFAULT NULL,
  `decision_note` varchar(255) DEFAULT NULL,
  `reviewed_at` datetime DEFAULT NULL,
  `disbursement_transaction_id` int(11) DEFAULT NULL,
  `disbursed_at` datetime DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT current_timestamp(6),
  `updated_at` datetime(6) NOT NULL DEFAULT current_timestamp(6) ON UPDATE current_timestamp(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `IDX_365db143bcb8f027475c714de1` (`disbursement_transaction_id`),
  UNIQUE KEY `REL_365db143bcb8f027475c714de1` (`disbursement_transaction_id`),
  KEY `IDX_a630540e1bb9644436a2258c3d` (`status`),
  KEY `FK_d135791c39e46e13ca4c2725fbb` (`user_id`),
  KEY `FK_4ce963bc3bec7afe5ade6698eff` (`disbursement_account_id`),
  KEY `FK_c830b4b29b976f997cfac81781f` (`reviewed_by_id`),
  CONSTRAINT `FK_365db143bcb8f027475c714de1e` FOREIGN KEY (`disbursement_transaction_id`) REFERENCES `transactions` (`id`) ON UPDATE NO ACTION,
  CONSTRAINT `FK_4ce963bc3bec7afe5ade6698eff` FOREIGN KEY (`disbursement_account_id`) REFERENCES `accounts` (`id`) ON UPDATE NO ACTION,
  CONSTRAINT `FK_c830b4b29b976f997cfac81781f` FOREIGN KEY (`reviewed_by_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE NO ACTION,
  CONSTRAINT `FK_d135791c39e46e13ca4c2725fbb` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON UPDATE NO ACTION
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `loans`
--

LOCK TABLES `loans` WRITE;
/*!40000 ALTER TABLE `loans` DISABLE KEYS */;
INSERT INTO `loans` (`id`, `user_id`, `disbursement_account_id`, `principal`, `interest_rate`, `term_months`, `monthly_amortization`, `purpose`, `status`, `reviewed_by_id`, `decision_note`, `reviewed_at`, `disbursement_transaction_id`, `disbursed_at`, `created_at`, `updated_at`) VALUES (1,3,1,100000.00,10.00,24,4614.49,'Home renovation','PENDING',NULL,NULL,NULL,NULL,NULL,'2026-11-27 13:12:41.867444','2026-11-27 13:12:41.867444');
/*!40000 ALTER TABLE `loans` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `transactions`
--

DROP TABLE IF EXISTS `transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `transactions` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `reference_no` varchar(30) NOT NULL,
  `type` enum('DEPOSIT','WITHDRAWAL','TRANSFER','LOAN_DISBURSEMENT') NOT NULL,
  `amount` decimal(15,2) NOT NULL,
  `status` enum('COMPLETED','ON_HOLD','REVERSED','FAILED') NOT NULL DEFAULT 'COMPLETED',
  `description` varchar(255) DEFAULT NULL,
  `remarks` varchar(255) DEFAULT NULL,
  `source_account_id` int(11) DEFAULT NULL,
  `destination_account_id` int(11) DEFAULT NULL,
  `initiated_by_id` int(11) NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT current_timestamp(6),
  `updated_at` datetime(6) NOT NULL DEFAULT current_timestamp(6) ON UPDATE current_timestamp(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `IDX_3bd26e7bdc5e0d0b3dc54eef7b` (`reference_no`),
  KEY `IDX_da87c55b3bbbe96c6ed88ea7ee` (`status`),
  KEY `IDX_bba874b37be35df7d9f7f8cdef` (`source_account_id`,`created_at`),
  KEY `FK_98c19d7f096b4ab011d3547eb0d` (`destination_account_id`),
  KEY `FK_147832556ba4eae20c1eeca7569` (`initiated_by_id`),
  CONSTRAINT `FK_147832556ba4eae20c1eeca7569` FOREIGN KEY (`initiated_by_id`) REFERENCES `users` (`id`) ON UPDATE NO ACTION,
  CONSTRAINT `FK_98c19d7f096b4ab011d3547eb0d` FOREIGN KEY (`destination_account_id`) REFERENCES `accounts` (`id`) ON UPDATE NO ACTION,
  CONSTRAINT `FK_a008a672b1acca7f679de9f2a2a` FOREIGN KEY (`source_account_id`) REFERENCES `accounts` (`id`) ON UPDATE NO ACTION
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `transactions`
--

LOCK TABLES `transactions` WRITE;
/*!40000 ALTER TABLE `transactions` DISABLE KEYS */;
INSERT INTO `transactions` (`id`, `reference_no`, `type`, `amount`, `status`, `description`, `remarks`, `source_account_id`, `destination_account_id`, `initiated_by_id`, `created_at`, `updated_at`) VALUES (1,'TXN-SEED-0001','DEPOSIT',127500.00,'COMPLETED','Initial deposit',NULL,NULL,1,2,'2026-09-28 13:12:41.832000','2026-09-28 13:12:41.832000'),(2,'TXN-SEED-0002','DEPOSIT',15000.00,'COMPLETED','Initial deposit',NULL,NULL,2,2,'2026-09-28 13:12:41.832000','2026-09-28 13:12:41.832000'),(3,'TXN-SEED-0003','DEPOSIT',77500.00,'COMPLETED','Initial deposit',NULL,NULL,3,2,'2026-09-29 13:12:41.832000','2026-09-29 13:12:41.832000'),(4,'TXN-SEED-0004','TRANSFER',2500.00,'COMPLETED','Dinner share',NULL,1,3,3,'2026-10-28 13:12:41.832000','2026-10-28 13:12:41.832000'),(5,'TXN-SEED-0005','TRANSFER',55000.00,'ON_HOLD','Payment for motorcycle','On hold pending fraud review',3,1,4,'2026-11-26 13:12:41.832000','2026-11-26 13:12:41.832000');
/*!40000 ALTER TABLE `transactions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `full_name` varchar(100) NOT NULL,
  `email` varchar(120) NOT NULL,
  `password_hash` varchar(100) NOT NULL,
  `phone` varchar(20) DEFAULT NULL,
  `role` enum('CUSTOMER','STAFF','ADMIN') NOT NULL DEFAULT 'CUSTOMER',
  `is_active` tinyint(4) NOT NULL DEFAULT 1,
  `created_at` datetime(6) NOT NULL DEFAULT current_timestamp(6),
  `updated_at` datetime(6) NOT NULL DEFAULT current_timestamp(6) ON UPDATE current_timestamp(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `IDX_97672ac88f789774dd47f7c8be` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` (`id`, `full_name`, `email`, `password_hash`, `phone`, `role`, `is_active`, `created_at`, `updated_at`) VALUES (1,'System Administrator','admin@pulsebank.test','$2b$10$jUrp7AHCyMqN5t5bWTgbeuOekCKwILY/BZ4QdHjzLEdNfDhsQiJIO',NULL,'ADMIN',1,'2026-08-24 13:12:41.871000','2026-08-24 13:12:41.871000'),(2,'Carlo Mendoza','officer@pulsebank.test','$2b$10$pBI0EyHChlwx0w5hNIareebaI6Yn6s.0bmshFfv4mJo1qIWg5vWHC','09170000001','STAFF',1,'2026-08-24 13:12:41.871000','2026-08-24 13:12:41.871000'),(3,'Juan Dela Cruz','juan.delacruz@pulsebank.test','$2b$10$fuBNq6.I/VEFsZpGf69l1eWgzvzIyPjWETK90uf9dvHx.ziYOZbSK','09171234567','CUSTOMER',1,'2026-08-24 13:12:41.871000','2026-08-24 13:12:41.871000'),(4,'Maria Santos','maria.santos@pulsebank.test','$2b$10$mngHDLkm767WnFndde5ULOUNV/Hl30CXbnfaZcL8ASW6LYRG8LJpe','09181234567','CUSTOMER',1,'2026-08-24 13:12:41.871000','2026-08-24 13:12:41.871000');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping routines for database 'pulsebank'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-11-27 13:12:42
