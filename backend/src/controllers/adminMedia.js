const { dataSource } = require('../db/data-source');
const { appError } = require('../utils/appError');
const imageStorage = require('../utils/imageStorage');
const { parsePage } = require('../utils/pagination');

const PAGE_SIZE = 24;

const adminMediaController = {
  // GET /api/admin/media?page=1
  async getMediaList(req, res) {
    const page = parsePage(req.query.page);
    const [media, total] = await dataSource.getRepository('Media').findAndCount({
      order: { created_at: 'DESC' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    });

    res.json({
      status: 'success',
      data: media,
      meta: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) },
    });
  },

  // POST /api/admin/media（multipart/form-data，欄位 image）
  async uploadMedia(req, res) {
    const uploaded = await imageStorage.uploadBuffer(req.file.buffer, req.file.originalname);
    const media = await dataSource.getRepository('Media').save(uploaded);
    res.status(201).json({ status: 'success', data: media });
  },

  // POST /api/admin/media/import  { url }
  async importMedia(req, res) {
    const uploaded = await imageStorage.uploadFromUrl(req.body.url);
    const media = await dataSource.getRepository('Media').save(uploaded);
    res.status(201).json({ status: 'success', data: media });
  },

  // DELETE /api/admin/media/:id
  async deleteMedia(req, res, next) {
    const { id } = req.params;
    const mediaRepo = dataSource.getRepository('Media');
    const media = await mediaRepo.findOneBy({ id });
    if (!media) return next(appError(400, '圖片不存在'));

    // 有產品使用中的圖片不能刪除，否則產品頁會破圖。錯誤訊息列出使用中的產品名稱
    const usages = await dataSource.getRepository('TourImage').find({
      where: { url: media.url },
      relations: { tour: true },
    });
    if (usages.length) {
      const titles = [...new Set(usages.map((usage) => usage.tour.title))];
      return next(appError(400, `這張圖片還有行程在使用，請先移除：${titles.join('、')}`));
    }

    // 先刪 Cloudinary 再刪資料庫：Cloudinary 刪除失敗時資料庫紀錄還在，可以重試；
    // 順序相反的話，失敗時雲端檔案會失去對應紀錄，無法再從後台刪除
    await imageStorage.destroy(media.public_id);
    await mediaRepo.delete(id);
    res.json({ status: 'success', data: null });
  },
};

module.exports = adminMediaController;
