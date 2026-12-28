import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTourMinGroupSize1791650672157 implements MigrationInterface {
  name = 'AddTourMinGroupSize1791650672157';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "tours" ADD "min_group_size" integer NOT NULL DEFAULT '15'`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tours" DROP COLUMN "min_group_size"`);
  }
}
