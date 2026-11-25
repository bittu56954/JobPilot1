const Application = require('../models/Application');
const Job = require('../models/Job');
const JobMatch = require('../models/JobMatch');

exports.getAnalyticsOverview = async (req, res, next) => {
  try {
    const userId = req.user._id;

    // 1. Applications by status breakdown
    const statusCounts = await Application.aggregate([
      { $match: { userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const formattedStatusCounts = [
      'Discovered',
      'Requires User Action',
      'Applied — Verified',
      'Applied',
      'Under Review',
      'Interview',
      'Offer',
      'Rejected',
    ].map((status) => {
      const found = statusCounts.find((s) => s._id === status);
      return { status, count: found ? found.count : 0 };
    });

    // 2. Score distribution
    const matches = await JobMatch.find({ userId });
    const scoreBuckets = [
      { range: '90-100%', count: 0 },
      { range: '80-89%', count: 0 },
      { range: '70-79%', count: 0 },
      { range: 'Below 70%', count: 0 },
    ];

    matches.forEach((m) => {
      if (m.overallScore >= 90) scoreBuckets[0].count++;
      else if (m.overallScore >= 80) scoreBuckets[1].count++;
      else if (m.overallScore >= 70) scoreBuckets[2].count++;
      else scoreBuckets[3].count++;
    });

    // 3. Applications by source
    const apps = await Application.find({ userId }).populate('jobId');
    const sourceCounts = {};
    apps.forEach((a) => {
      const src = a.jobId?.source || 'Direct Feed';
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;
    });

    const applicationsBySource = Object.entries(sourceCounts).map(([source, count]) => ({
      source,
      count,
    }));

    // 4. Key performance conversion rates
    // Strictly confirmed submissions with verified evidence
    const totalApplied = apps.filter((a) => ['Applied — Verified', 'Submitted', 'Under Review', 'Interview', 'Offer'].includes(a.status)).length;
    const interviews = apps.filter((a) => a.status === 'Interview' || a.status === 'Offer').length;
    const conversionRate = totalApplied > 0 ? Math.round((interviews / totalApplied) * 100) : 0;

    res.status(200).json({
      success: true,
      analytics: {
        totalApplications: apps.length,
        totalApplied,
        interviews,
        conversionRate,
        formattedStatusCounts,
        scoreBuckets,
        applicationsBySource,
      },
    });
  } catch (error) {
    next(error);
  }
};
