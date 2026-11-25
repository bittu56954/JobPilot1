const User = require('../models/User');
const UserPreference = require('../models/UserPreference');
const AuditLog = require('../models/AuditLog');

// API-011: Get user profile details
exports.getUserProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    res.status(200).json({
      success: true,
      profile: user,
    });
  } catch (error) {
    next(error);
  }
};

// API-012: Update user profile details
exports.updateUserProfile = async (req, res, next) => {
  try {
    const { name, headline } = req.body;
    const user = await User.findById(req.user._id);

    if (name) user.name = name;
    if (headline !== undefined) user.headline = headline;
    await user.save();

    await AuditLog.create({
      userId: req.user._id,
      action: 'UPDATE_PROFILE',
      entityType: 'User',
      entityId: user._id.toString(),
    });

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      profile: user,
    });
  } catch (error) {
    next(error);
  }
};

// API-013: Get job preferences
exports.getPreferences = async (req, res, next) => {
  try {
    let preferences = await UserPreference.findOne({ userId: req.user._id });
    if (!preferences) {
      preferences = await UserPreference.create({ userId: req.user._id });
    }

    res.status(200).json({
      success: true,
      preferences,
    });
  } catch (error) {
    next(error);
  }
};

// API-014: Update job preferences
exports.updatePreferences = async (req, res, next) => {
  try {
    const preferences = await UserPreference.findOneAndUpdate(
      { userId: req.user._id },
      { $set: req.body },
      { new: true, upsert: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Job preferences updated successfully',
      preferences,
    });
  } catch (error) {
    next(error);
  }
};

// API-015: Reset preferences to system defaults
exports.resetPreferences = async (req, res, next) => {
  try {
    const defaultData = {
      preferredJobTitles: ['Software Engineer', 'Full Stack Developer', 'React Developer'],
      targetSkills: ['JavaScript', 'React', 'Node.js', 'MongoDB'],
      preferredLocations: ['Remote', 'San Francisco', 'New York'],
      workplaceType: 'any',
      minMatchPercentage: 80,
      dailyApplicationLimit: 10,
      excludedCompanies: [],
      salaryMin: 0,
      salaryMax: 0,
    };

    const preferences = await UserPreference.findOneAndUpdate(
      { userId: req.user._id },
      { $set: defaultData },
      { new: true, upsert: true }
    );

    res.status(200).json({
      success: true,
      message: 'Preferences reset to system defaults',
      preferences,
    });
  } catch (error) {
    next(error);
  }
};

// API-016: Get target skills list
exports.getTargetSkills = async (req, res, next) => {
  try {
    const prefs = await UserPreference.findOne({ userId: req.user._id });
    res.status(200).json({
      success: true,
      targetSkills: prefs?.targetSkills || [],
    });
  } catch (error) {
    next(error);
  }
};

// API-017: Add target skill
exports.addTargetSkill = async (req, res, next) => {
  try {
    const { skill } = req.body;
    if (!skill || typeof skill !== 'string') {
      return res.status(400).json({ success: false, message: 'Skill string is required' });
    }

    const cleanSkill = skill.trim();
    const prefs = await UserPreference.findOneAndUpdate(
      { userId: req.user._id },
      { $addToSet: { targetSkills: cleanSkill } },
      { new: true, upsert: true }
    );

    res.status(200).json({
      success: true,
      message: `Skill "${cleanSkill}" added to targets`,
      targetSkills: prefs.targetSkills,
    });
  } catch (error) {
    next(error);
  }
};

// API-018: Remove target skill
exports.removeTargetSkill = async (req, res, next) => {
  try {
    const { skill } = req.params;
    const prefs = await UserPreference.findOneAndUpdate(
      { userId: req.user._id },
      { $pull: { targetSkills: skill } },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: `Skill "${skill}" removed from targets`,
      targetSkills: prefs?.targetSkills || [],
    });
  } catch (error) {
    next(error);
  }
};

// API-019: Get excluded companies list
exports.getExcludedCompanies = async (req, res, next) => {
  try {
    const prefs = await UserPreference.findOne({ userId: req.user._id });
    res.status(200).json({
      success: true,
      excludedCompanies: prefs?.excludedCompanies || [],
    });
  } catch (error) {
    next(error);
  }
};

// API-020: Toggle excluded company
exports.toggleExcludedCompany = async (req, res, next) => {
  try {
    const { company } = req.body;
    if (!company) {
      return res.status(400).json({ success: false, message: 'Company name is required' });
    }

    const cleanCompany = company.trim();
    const prefs = await UserPreference.findOne({ userId: req.user._id });
    const exists = prefs?.excludedCompanies?.some((c) => c.toLowerCase() === cleanCompany.toLowerCase());

    let updated;
    if (exists) {
      updated = await UserPreference.findOneAndUpdate(
        { userId: req.user._id },
        { $pull: { excludedCompanies: cleanCompany } },
        { new: true }
      );
    } else {
      updated = await UserPreference.findOneAndUpdate(
        { userId: req.user._id },
        { $addToSet: { excludedCompanies: cleanCompany } },
        { new: true, upsert: true }
      );
    }

    res.status(200).json({
      success: true,
      message: exists ? `Company "${cleanCompany}" unexcluded` : `Company "${cleanCompany}" excluded from matching`,
      isExcluded: !exists,
      excludedCompanies: updated.excludedCompanies,
    });
  } catch (error) {
    next(error);
  }
};
