import { Router } from 'express';
import { metaController } from '../controllers/metaController.js';

const router = Router();

// GET /api/categories - Whitelisted official categories
router.get('/categories', metaController.getCategories);

// GET /api/branches - List of 5 college branches
router.get('/branches', metaController.getBranches);

// GET /api/schema - Download exact SQL schema for AWS RDS / MySQL
router.get('/schema', metaController.getSchema);

export default router;
