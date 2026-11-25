const mongoose = require('mongoose');

/**
 * CandidateProfile Model
 * Stores verified candidate profile facts that cannot reliably be inferred from a resume
 * (e.g. notice period, current & expected salary, work authorization, relocation preference,
 * personal declarations/consent) for deterministic question answering.
 */
const candidateProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      default: '',
      trim: true,
    },
    email: {
      type: String,
      default: '',
      trim: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    currentLocation: {
      type: String,
      default: '',
      trim: true,
    },
    willingToRelocate: {
      type: Boolean,
      default: true,
    },
    workAuthorization: {
      type: String,
      default: 'Authorized to work indefinitely in India',
      trim: true,
    },
    noticePeriodDays: {
      type: Number,
      default: 30, // in days
    },
    noticePeriodText: {
      type: String,
      default: '30 Days',
    },
    currentSalary: {
      type: Number,
      default: 0,
    },
    expectedSalary: {
      type: Number,
      default: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    totalExperienceYears: {
      type: Number,
      default: null,
    },
    highestEducationDegree: {
      type: String,
      default: 'B.Tech / Bachelor of Engineering',
    },
    highestEducationInstitute: {
      type: String,
      default: '',
    },
    highestEducationGraduationYear: {
      type: String,
      default: '',
    },
    primarySkills: [{ type: String }],
    portfolioUrl: {
      type: String,
      default: '',
    },
    githubUrl: {
      type: String,
      default: '',
    },
    linkedinUrl: {
      type: String,
      default: '',
    },
    authorizedDeclarations: {
      type: Boolean,
      default: true,
      description: 'Candidate explicit authorization for standard job application screening declarations',
    },
    customAnswers: [
      {
        questionKeyword: { type: String, required: true },
        answerText: { type: String, required: true },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('CandidateProfile', candidateProfileSchema);
