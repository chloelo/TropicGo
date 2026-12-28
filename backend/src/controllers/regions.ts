import type { Request, Response } from 'express';
import { dataSource } from '../db/data-source';
import { RegionEntity } from '../entities/Region';

export const regionsController = {
  // GET /api/regions
  async getRegions(req: Request, res: Response) {
    const regionRepo = dataSource.getRepository(RegionEntity);
    const regions = await regionRepo.find({ order: { name: 'ASC' } });

    res.json({
      status: 'success',
      data: regions,
    });
  },
};
