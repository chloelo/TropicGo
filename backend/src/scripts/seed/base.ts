// 基本資料：地區、優惠券、管理員和示範帳號。只建立不存在的資料，已存在的不會改動
import bcrypt from 'bcryptjs';
import type { DataSource } from 'typeorm';
import { AdminEntity, type Admin } from '../../entities/Admin';
import { CouponEntity } from '../../entities/Coupon';
import { RegionEntity } from '../../entities/Region';

const REGIONS = [
  { name: '亞洲', slug: 'asia' },
  { name: '美洲', slug: 'america' },
  { name: '非洲', slug: 'africa' },
  { name: '大洋洲', slug: 'oceania' },
];

/** 從今天往後算幾年，格式 YYYY-MM-DD */
function yearsFromNow(years: number): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + years);
  return date.toLocaleDateString('en-CA'); // en-CA 的日期格式就是 YYYY-MM-DD
}

// 首頁「最新優惠」彈窗圖片上寫的折扣碼（percent 是要付的百分比，90 代表打 9 折），到期日是執行 seed 當天起算 5 年
const COUPONS = [
  {
    title: '全站 9 折優惠',
    code: 'tropicgo90',
    percent: 90,
    due_date: yearsFromNow(5),
    is_enabled: true,
  },
];

interface Account {
  email: string | undefined;
  password: string | undefined;
  name: string;
  role: Admin['role'];
}

// 帳號密碼從環境變數讀，不寫在程式碼裡（repo 是公開的）。
// 管理員有完整權限；示範帳號只能瀏覽，後台登入頁有「使用示範帳號登入」按鈕
const ACCOUNTS: Account[] = [
  {
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    name: '管理員',
    role: 'admin',
  },
  {
    email: process.env.DEMO_EMAIL,
    password: process.env.DEMO_PASSWORD,
    name: '示範帳號',
    role: 'demo',
  },
];

export async function run(dataSource: DataSource) {
  const regionRepo = dataSource.getRepository(RegionEntity);
  for (const region of REGIONS) {
    const exists = await regionRepo.findOneBy({ slug: region.slug });
    if (!exists) {
      await regionRepo.save(region);
      console.log(`+ Region: ${region.name}`);
    }
  }

  const couponRepo = dataSource.getRepository(CouponEntity);
  for (const coupon of COUPONS) {
    const exists = await couponRepo.findOneBy({ code: coupon.code });
    if (!exists) {
      await couponRepo.save(coupon);
      console.log(`+ Coupon: ${coupon.code}`);
    }
  }

  const adminRepo = dataSource.getRepository(AdminEntity);
  for (const account of ACCOUNTS) {
    if (!account.email || !account.password) {
      console.log(`! 略過 ${account.role} 帳號：環境變數沒有設定帳號或密碼`);
      continue;
    }
    // 只建立不存在的帳號，不會改動已存在帳號的密碼；要改密碼用 npm run reset-password
    const exists = await adminRepo.findOneBy({ email: account.email });
    if (exists) {
      console.log(`= 帳號已存在：${account.email}`);
      continue;
    }
    const hashed = await bcrypt.hash(account.password, 10);
    await adminRepo.save({ ...account, email: account.email, password: hashed });
    console.log(`+ 建立 ${account.role} 帳號：${account.email}`);
  }
}
