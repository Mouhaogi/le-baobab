import { existsSync } from 'node:fs';
import { Sequelize, DataTypes, Op } from 'sequelize';

if (existsSync('.env')) process.loadEnvFile();

const env = process.env;
if (!env.DB_NAME || !env.DB_USER) {
  throw new Error('Set DB_NAME and DB_USER in .env or in the service environment.');
}
const ssl = env.DB_SSL === 'true' ? {
  rejectUnauthorized: true,
  ...(env.DB_SSL_CA && { ca: env.DB_SSL_CA.replace(/\\n/g, '\n') })
} : undefined;

export const db = new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD || '', {
  dialect: 'mysql',
  host: env.DB_HOST || '127.0.0.1',
  port: Number(env.DB_PORT || 3306),
  dialectOptions: { ssl },
  logging: false,
  define: { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' }
});

export const User = db.define('User', {
  name: { type: DataTypes.STRING(80), allowNull: false },
  email: { type: DataTypes.STRING(254), allowNull: false, unique: true },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  role: { type: DataTypes.ENUM('customer', 'admin'), defaultValue: 'customer', allowNull: false }
});

export const Session = db.define('Session', {
  tokenHash: { type: DataTypes.STRING(64), primaryKey: true },
  expiresAt: { type: DataTypes.DATE, allowNull: false }
});

export const Dish = db.define('Dish', {
  name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  description: { type: DataTypes.STRING, allowNull: false },
  category: { type: DataTypes.ENUM('main', 'drink', 'dessert'), allowNull: false },
  price: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false }
});

// One row per daily service time. Capacity is counted separately for each date.
export const Slot = db.define('Slot', {
  time: { type: DataTypes.STRING(5), primaryKey: true },
  capacity: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false }
});

export const Reservation = db.define('Reservation', {
  date: { type: DataTypes.DATEONLY, allowNull: false },
  guests: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  status: {
    type: DataTypes.ENUM('pending', 'confirmed', 'declined', 'cancelled'),
    allowNull: false, defaultValue: 'pending'
  }
}, { indexes: [{ fields: ['date', 'time', 'status'] }] });

Session.belongsTo(User, { foreignKey: { name: 'userId', allowNull: false }, onDelete: 'CASCADE' });
Reservation.belongsTo(User, { foreignKey: { name: 'userId', allowNull: false } });
Reservation.belongsTo(Slot, { foreignKey: { name: 'time', allowNull: false } });

const menu = [
  ['Thiéboudienne', 'Rice with fish and vegetables.', 'main', 5500],
  ['Chicken Yassa', 'Chicken with onions, lemon, and rice.', 'main', 6000],
  ['Beef Mafé', 'Beef in peanut sauce, served with rice.', 'main', 5000],
  ['Bissap Juice', 'Refreshing hibiscus drink.', 'drink', 1500],
  ['Ginger Juice', 'Fresh ginger drink.', 'drink', 1500],
  ['Thiakry', 'Sweet millet couscous with yogurt.', 'dessert', 2000]
];

export async function initialize() {
  await db.authenticate();
  await db.sync(); // Create missing tables without deleting existing records.
  for (const [name, description, category, price] of menu) {
    await Dish.findOrCreate({ where: { name }, defaults: { description, category, price } });
  }
  for (const time of ['12:00', '13:00', '14:00', '19:00', '20:00', '21:00']) {
    await Slot.findOrCreate({ where: { time }, defaults: { capacity: 12 } });
  }
  await Session.destroy({ where: { expiresAt: { [Op.lt]: new Date() } } });
}
