import type { MigrationInterface, QueryRunner } from 'typeorm';

/** 直接轉換型別以保留現有的到期日（自動產生的寫法會刪除欄位再重建） */
export class ChangeCouponDueDateToDate1798425177277 implements MigrationInterface {
  name = 'ChangeCouponDueDateToDate1798425177277';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "coupons" ALTER COLUMN "due_date" TYPE date USING "due_date"::date`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "coupons" ALTER COLUMN "due_date" TYPE timestamp USING "due_date"::timestamp`,
    );
  }
}
