// 圖庫：上傳到 Cloudinary 的圖片。產品圖片（tour_images）只能使用圖庫裡的網址
import { EntitySchema } from 'typeorm';

export interface Media {
  id: string;
  public_id: string;
  url: string;
  width: number;
  height: number;
  bytes: number;
  created_at: Date;
}

export const MediaEntity = new EntitySchema<Media>({
  name: 'Media',
  tableName: 'media',

  columns: {
    id: {
      type: 'uuid',
      primary: true,
      generated: 'uuid',
      nullable: false,
    },
    // Cloudinary 上的檔案 ID（含資料夾），刪除檔案時要用
    public_id: {
      type: 'varchar',
      length: 255,
      unique: true,
      nullable: false,
    },
    url: {
      type: 'varchar',
      length: 2048,
      unique: true,
      nullable: false,
    },
    width: {
      type: 'integer',
      nullable: false,
    },
    height: {
      type: 'integer',
      nullable: false,
    },
    // 檔案大小（bytes），是上傳時縮圖後的大小
    bytes: {
      type: 'integer',
      nullable: false,
    },
    created_at: {
      type: 'timestamp',
      createDate: true,
      nullable: false,
    },
  },
});
