import { Request, Response } from 'express';
import fs from 'fs';
import { db, OFFICIAL_CATEGORIES } from '../config/database.js';
import { appConfig } from '../config/appConfig.js';

export const metaController = {
  async getBranches(_req: Request, res: Response): Promise<void> {
    try {
      const branches = db.getBranches();
      res.status(200).json({
        success: true,
        count: branches.length,
        data: branches,
      });
    } catch (error: any) {
      console.error('[metaController.getBranches] Error:', error);
      res.status(500).json({ success: false, message: 'Failed to retrieve college branches.' });
    }
  },

  async getCategories(_req: Request, res: Response): Promise<void> {
    try {
      res.status(200).json({
        success: true,
        count: OFFICIAL_CATEGORIES.length,
        data: OFFICIAL_CATEGORIES,
      });
    } catch (error: any) {
      console.error('[metaController.getCategories] Error:', error);
      res.status(500).json({ success: false, message: 'Failed to retrieve notice categories.' });
    }
  },

  async getSchema(_req: Request, res: Response): Promise<void> {
    try {
      const schemaPath = appConfig.paths.schemaFile;
      const content = fs.existsSync(schemaPath)
        ? fs.readFileSync(schemaPath, 'utf-8')
        : '-- Schema file not found';
      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Content-Disposition', 'attachment; filename="rec_rewa_digital_notice_board.sql"');
      res.status(200).send(content);
    } catch (error: any) {
      console.error('[metaController.getSchema] Error:', error);
      res.status(500).send('-- Error reading schema');
    }
  },
};
