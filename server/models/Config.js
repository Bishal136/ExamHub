import mongoose from 'mongoose';

const ConfigSchema = new mongoose.Schema({
  key: { type: String, default: 'global_config', unique: true },
  pointsSystem: {
    firstPlace: { type: Number, default: 100 },
    secondPlace: { type: Number, default: 70 },
    thirdPlace: { type: Number, default: 50 },
    participationCorrect: { type: Number, default: 30 },
    participationIncorrect: { type: Number, default: 10 },
    speedBonus: { type: Number, default: 15 }
  },
  sessionDefaults: {
    maxStudents: { type: Number, default: 4 },
    defaultTimeLimit: { type: Number, default: 60 }
  },
  features: {
    registrationOpen: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false }
  }
});

const Config = mongoose.model('Config', ConfigSchema);
export default Config;
export const getGlobalConfig = async () => {
  try {
    let config = await Config.findOne({ key: 'global_config' });
    if (!config) {
      config = new Config();
      await config.save();
    }
    return config;
  } catch (err) {
    console.error('Error fetching global config:', err);
    return new Config();
  }
};
