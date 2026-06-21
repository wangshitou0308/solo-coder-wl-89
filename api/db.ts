import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, '..', 'data', 'database.db');

const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const initTables = () => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      real_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('technician', 'lab_technician', 'auditor')),
      phone TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_no TEXT UNIQUE NOT NULL,
      project_name TEXT NOT NULL,
      location TEXT,
      client TEXT,
      start_date DATE,
      end_date DATE,
      project_leader INTEGER,
      status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
      description TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (project_leader) REFERENCES users(id),
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS boreholes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL,
      hole_no TEXT NOT NULL,
      coordinate_x REAL,
      coordinate_y REAL,
      coordinate_z REAL,
      hole_elevation REAL NOT NULL,
      final_depth REAL NOT NULL,
      drill_team TEXT,
      drill_date DATE,
      recorder INTEGER,
      status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'audited', 'locked')),
      locked_by INTEGER,
      locked_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (project_id, hole_no),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (recorder) REFERENCES users(id),
      FOREIGN KEY (locked_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS strata (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      borehole_id INTEGER NOT NULL,
      layer_no INTEGER NOT NULL,
      soil_name TEXT NOT NULL,
      soil_classification TEXT,
      layer_bottom_depth REAL NOT NULL,
      color TEXT,
      humidity TEXT CHECK (humidity IN ('dry', 'slightly_wet', 'wet', 'saturated')),
      density TEXT CHECK (density IN ('loose', 'slightly_dense', 'medium_dense', 'dense', 'very_dense')),
      consistency TEXT CHECK (consistency IN ('soft', 'plastic', 'hard')),
      inclusions TEXT,
      description TEXT,
      is_abnormal INTEGER DEFAULT 0,
      abnormal_reason TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (borehole_id, layer_no),
      FOREIGN KEY (borehole_id) REFERENCES boreholes(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS in_situ_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      borehole_id INTEGER NOT NULL,
      test_type TEXT NOT NULL CHECK (test_type IN ('spt', 'dpt')),
      test_depth REAL NOT NULL,
      blow_count INTEGER,
      corrected_blow_count REAL,
      penetration_length REAL,
      description TEXT,
      is_abnormal INTEGER DEFAULT 0,
      abnormal_reason TEXT,
      created_by INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (borehole_id) REFERENCES boreholes(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS soil_samples (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      borehole_id INTEGER NOT NULL,
      sample_no TEXT NOT NULL,
      sample_depth_from REAL NOT NULL,
      sample_depth_to REAL NOT NULL,
      stratum_id INTEGER,
      sample_type TEXT CHECK (sample_type IN ('undisturbed', 'disturbed')),
      quality TEXT CHECK (quality IN ('good', 'fair', 'poor')),
      sampling_date DATE,
      sampler TEXT,
      remarks TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE (borehole_id, sample_no),
      FOREIGN KEY (borehole_id) REFERENCES boreholes(id) ON DELETE CASCADE,
      FOREIGN KEY (stratum_id) REFERENCES strata(id)
    );

    CREATE TABLE IF NOT EXISTS physical_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sample_id INTEGER NOT NULL,
      moisture_content REAL,
      natural_density REAL,
      dry_density REAL,
      specific_gravity REAL,
      void_ratio REAL,
      porosity REAL,
      saturation REAL,
      liquid_limit REAL,
      plastic_limit REAL,
      plasticity_index REAL,
      liquid_index REAL,
      grain_analysis TEXT,
      is_abnormal INTEGER DEFAULT 0,
      abnormal_reason TEXT,
      tested_by INTEGER,
      tested_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sample_id) REFERENCES soil_samples(id) ON DELETE CASCADE,
      FOREIGN KEY (tested_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS mechanical_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sample_id INTEGER NOT NULL,
      test_type TEXT NOT NULL CHECK (test_type IN ('direct_shear', 'consolidation', 'triaxial', 'unconfined')),
      cohesion REAL,
      friction_angle REAL,
      compression_modulus REAL,
      deformation_modulus REAL,
      unconfined_strength REAL,
      consolidation_coefficient REAL,
      results_data TEXT,
      is_abnormal INTEGER DEFAULT 0,
      abnormal_reason TEXT,
      tested_by INTEGER,
      tested_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (sample_id) REFERENCES soil_samples(id) ON DELETE CASCADE,
      FOREIGN KEY (tested_by) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS audit_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      borehole_id INTEGER NOT NULL,
      auditor_id INTEGER NOT NULL,
      audit_result TEXT NOT NULL CHECK (audit_result IN ('approved', 'rejected', 'needs_revision')),
      comments TEXT,
      audited_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (borehole_id) REFERENCES boreholes(id) ON DELETE CASCADE,
      FOREIGN KEY (auditor_id) REFERENCES users(id)
    );
  `);
};

const seedInitialData = () => {
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCount.count === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (username, password, real_name, role, phone)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertUser.run('tech01', '123456', '张工', 'technician', '13800138001');
    insertUser.run('lab01', '123456', '李工', 'lab_technician', '13800138002');
    insertUser.run('audit01', '123456', '王总', 'auditor', '13800138003');
  }
};

export const initDB = () => {
  initTables();
  seedInitialData();
};

export default db;
