/**
 * @typedef {import('typeorm').MigrationInterface} MigrationInterface
 * @typedef {import('typeorm').QueryRunner} QueryRunner
 */

/**
 * 直接轉換型別以保留現有的到期日（自動產生的寫法會刪除欄位再重建）
 * @class
 * @implements {MigrationInterface}
 */
module.exports = class ChangeCouponDueDateToDate1798425177277 {
  name = 'ChangeCouponDueDateToDate1798425177277';

  /**
   * @param {QueryRunner} queryRunner
   */
  async up(queryRunner) {
    await queryRunner.query(
      `ALTER TABLE "coupons" ALTER COLUMN "due_date" TYPE date USING "due_date"::date`,
    );
  }

  /**
   * @param {QueryRunner} queryRunner
   */
  async down(queryRunner) {
    await queryRunner.query(
      `ALTER TABLE "coupons" ALTER COLUMN "due_date" TYPE timestamp USING "due_date"::timestamp`,
    );
  }
};
