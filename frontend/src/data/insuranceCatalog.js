// ============================================================================
// FINTWIN EXPLORE & COMPARE INDIAN INSURANCE PLANS CATALOG
// Clearly labeled indicative/demo reference plans linking directly to official insurer portals
// ============================================================================

export const EXPLORE_INSURANCE_CATEGORIES = [
  'All Plans',
  'Life Insurance',
  'Term Insurance',
  'Health Insurance',
  'Family Floater',
  'Senior Citizen Health Insurance',
  'Personal Accident',
  'Critical Illness',
  'Vehicle Insurance',
  'Home Insurance',
  'Travel Insurance'
];

export const EXPLORE_INSURANCE_PLANS = [
  {
    id: 'plan-hdfc-c2p',
    provider: 'HDFC Life',
    policyName: 'Click 2 Protect Super (Term Plan)',
    category: 'Term Insurance',
    policyType: 'Pure Term Life',
    entryAge: '18 – 65 Years',
    coverageAmount: 10000000,
    coverageLabel: '₹50 Lakh – ₹5 Cr+ (Custom)',
    indicativePremium: 12000,
    premiumLabel: 'Indicative ~₹10,000 – ₹18,000/yr (varies by age/smoking)',
    policyDuration: 'Up to Age 85 (10–40+ yrs)',
    paymentFrequency: 'Monthly / Yearly',
    waitingPeriod: 'Immediate accident cover (suicide clause 12 months)',
    roomRentLimit: 'N/A (Term Life)',
    copayment: 'N/A',
    preExistingCoverage: 'Subject to underwriting disclosure at proposal',
    renewalConditions: 'Level premium throughout selected policy term',
    keyBenefits: [
      'Pure term life sum assured protection for family dependents',
      'Optional Return of Premium and Critical Illness riders',
      'Tax deduction eligibility on premiums under Sec 80C (Old Regime)'
    ],
    majorExclusions: [
      'Suicide within 12 months from policy inception (standard IRDAI clause)',
      'Undisclosed pre-existing medical conditions at onboarding'
    ],
    additionalBenefits: 'Whole-life cover and increasing/decreasing cover variants',
    claimSettlementNote: 'Check latest verified CSR in IRDAI Annual Report / HDFC Life public disclosures',
    officialUrl: 'https://www.hdfclife.com/term-insurance-plans/click-2-protect-super'
  },
  {
    id: 'plan-tata-aia-sampoorna',
    provider: 'Tata AIA Life',
    policyName: 'Sampoorna Raksha Supreme',
    category: 'Life Insurance',
    policyType: 'Term / Life Protection',
    entryAge: '18 – 65 Years',
    coverageAmount: 10000000,
    coverageLabel: '₹25 Lakh – ₹5 Cr+ (Custom)',
    indicativePremium: 13500,
    premiumLabel: 'Indicative ~₹11,000 – ₹20,000/yr (age-dependent)',
    policyDuration: '10 – 40 Years / Whole Life',
    paymentFrequency: 'Monthly / Quarterly / Yearly',
    waitingPeriod: 'Immediate risk cover post issuance',
    roomRentLimit: 'N/A (Life Insurance)',
    copayment: 'N/A',
    preExistingCoverage: 'Full medical underwriting disclosure required',
    renewalConditions: 'Fixed term premium schedule; limited-pay options',
    keyBenefits: [
      'Lump-sum or staggered monthly income payout options for nominees',
      'In-built terminal illness accelerated payout (per policy terms)',
      'Optional accidental death & disability riders'
    ],
    majorExclusions: [
      '12-month suicide exclusion clause',
      'Material non-disclosure or misrepresentation during proposal'
    ],
    additionalBenefits: 'Life stage cover enhancement on marriage or childbirth',
    claimSettlementNote: 'Verify current CSR on IRDAI / Tata AIA official disclosures',
    officialUrl: 'https://www.tataaia.com/term-insurance-plans/sampoorna-raksha-supreme.html'
  },
  {
    id: 'plan-star-optima',
    provider: 'Star Health & Allied Insurance',
    policyName: 'Family Health Optima Insurance Plan',
    category: 'Family Floater',
    policyType: 'Family Floater Health',
    entryAge: '18 – 65 Years (Children 16 days+)',
    coverageAmount: 1000000,
    coverageLabel: '₹3 Lakh – ₹25 Lakh Floater',
    indicativePremium: 18500,
    premiumLabel: 'Indicative ~₹14,000 – ₹28,000/yr (family size dependent)',
    policyDuration: '1 – 3 Years (Lifelong Renewable)',
    paymentFrequency: 'Yearly',
    waitingPeriod: '30 days initial; 24–36 months PED/specific illness',
    roomRentLimit: 'Single Private A/C Room (check exact sum-insured tier)',
    copayment: '20% Co-pay may apply for entry age 61+ (verify wording)',
    preExistingCoverage: 'Covered after applicable 36-month waiting period',
    renewalConditions: 'Guaranteed lifelong renewability per IRDAI norms',
    keyBenefits: [
      'Single sum insured shared across spouse and dependent children',
      'Automatic restoration of 100% sum insured per policy terms',
      'Cashless hospitalization across network hospitals'
    ],
    majorExclusions: [
      'Waiting periods (30-day initial, specified diseases, pre-existing)',
      'Non-medical consumables, cosmetic procedures unless covered by rider'
    ],
    additionalBenefits: 'Annual preventive health check-up and donor expenses',
    claimSettlementNote: 'Verify latest health claim settlement & incurred claim ratio on IRDAI / Star Health portal',
    officialUrl: 'https://www.starhealth.in/health-insurance/family-health-optima-insurance-plan/'
  },
  {
    id: 'plan-niva-reassure',
    provider: 'Niva Bupa Health Insurance',
    policyName: 'ReAssure 2.0 Health Plan',
    category: 'Health Insurance',
    policyType: 'Individual / Family Floater',
    entryAge: '18 – 65+ Years',
    coverageAmount: 1000000,
    coverageLabel: '₹5 Lakh – ₹1 Cr',
    indicativePremium: 16500,
    premiumLabel: 'Indicative ~₹12,000 – ₹25,000/yr (age & city tier)',
    policyDuration: '1 – 3 Years (Lifelong Renewable)',
    paymentFrequency: 'Monthly / Yearly',
    waitingPeriod: '30 days initial; 24–36 months specified/PED',
    roomRentLimit: 'No room rent capping (Single private/any room variants)',
    copayment: 'Zero mandatory co-pay for standard entry ages',
    preExistingCoverage: 'Covered post statutory waiting period',
    renewalConditions: 'Lifelong renewability with Lock the Clock age benefit',
    keyBenefits: [
      'Unlimited ReAssure+ trigger for related & unrelated illnesses',
      'Booster+ unused base sum insured carry-forward option',
      'No room rent restriction on eligible variants'
    ],
    majorExclusions: [
      'Initial 30-day & pre-existing waiting periods',
      'Unproven treatments, self-inflicted injuries, war/nuclear risks'
    ],
    additionalBenefits: 'Daycare treatments, AYUSH coverage, annual health checkups',
    claimSettlementNote: 'Verify latest Niva Bupa CSR & network list on official website',
    officialUrl: 'https://www.nivabupa.com/health-insurance-plans/reassure-2.html'
  },
  {
    id: 'plan-senior-care',
    provider: 'Star Health / Care Health',
    policyName: 'Senior Citizen Red Carpet Health Plan',
    category: 'Senior Citizen Health Insurance',
    policyType: 'Senior Citizen Indemnity',
    entryAge: '60 – 75 Years',
    coverageAmount: 500000,
    coverageLabel: '₹1 Lakh – ₹25 Lakh',
    indicativePremium: 24000,
    premiumLabel: 'Indicative ~₹18,000 – ₹38,000/yr (varies by age & SI)',
    policyDuration: '1 – 3 Years',
    paymentFrequency: 'Yearly',
    waitingPeriod: '12–24 months PED waiting period (check brochure)',
    roomRentLimit: '1% of Sum Insured / Single Room sub-limit (verify)',
    copayment: 'Mandatory 30% co-payment typically applies',
    preExistingCoverage: 'Shorter PED waiting period options vs regular plans',
    renewalConditions: 'Lifelong renewal under IRDAI guidelines',
    keyBenefits: [
      'Designed specifically for senior citizens aged 60–75 without pre-medical in select tiers',
      'Covers outpatient consultations in select network hospitals',
      'Section 80D higher deduction eligibility up to ₹50,000 (Old Regime)'
    ],
    majorExclusions: [
      '30% co-pay & disease sub-limits on cataract/knee replacement',
      'Excluded non-medical items unless rider opted'
    ],
    additionalBenefits: 'Daycare procedures and modern treatments capped per policy schedule',
    claimSettlementNote: 'Check exact sub-limits and co-pay schedule on insurer brochure',
    officialUrl: 'https://www.starhealth.in/health-insurance/senior-citizens-red-carpet/'
  },
  {
    id: 'plan-pa-hdfc',
    provider: 'HDFC ERGO',
    policyName: 'Personal Accident Suraksha Shield',
    category: 'Personal Accident',
    policyType: 'Fixed-Benefit Accident',
    entryAge: '18 – 65 Years',
    coverageAmount: 2500000,
    coverageLabel: '₹5 Lakh – ₹1 Cr',
    indicativePremium: 3200,
    premiumLabel: 'Indicative ~₹2,000 – ₹5,000/yr',
    policyDuration: '1 – 3 Years',
    paymentFrequency: 'Yearly',
    waitingPeriod: 'Zero waiting period (accidental events)',
    roomRentLimit: 'N/A (Lump-sum disability/death benefit)',
    copayment: 'Zero co-pay',
    preExistingCoverage: 'Covers accidental injuries only (not illnesses)',
    renewalConditions: 'Renewable annually subject to age & occupation rules',
    keyBenefits: [
      '100% payout on accidental death or permanent total disability',
      'Weekly temporary total disability income replacement benefit',
      'Worldwide 24x7 accident coverage'
    ],
    majorExclusions: [
      'Natural illness, intoxication, adventure sports unless rider added',
      'Self-inflicted injuries or war/criminal acts'
    ],
    additionalBenefits: 'Child education bonus & broken bone benefit options',
    claimSettlementNote: 'Confirm occupation risk class & claim process on HDFC ERGO website',
    officialUrl: 'https://www.hdfcergo.com/personal-accident-insurance'
  },
  {
    id: 'plan-ci-bajaj',
    provider: 'Bajaj Allianz General Insurance',
    policyName: 'Criti Care Illness Protection',
    category: 'Critical Illness',
    policyType: 'Lump-Sum Benefit',
    entryAge: '18 – 65 Years',
    coverageAmount: 1500000,
    coverageLabel: '₹5 Lakh – ₹50 Lakh',
    indicativePremium: 7500,
    premiumLabel: 'Indicative ~₹5,500 – ₹12,000/yr',
    policyDuration: '1 – 3 Years',
    paymentFrequency: 'Yearly',
    waitingPeriod: '90 days initial + 30-day survival period',
    roomRentLimit: 'N/A (Fixed lump sum on diagnosis)',
    copayment: 'Zero co-pay',
    preExistingCoverage: 'Pre-existing conditions excluded for 36 months',
    renewalConditions: 'Lifelong renewability subject to no prior claim on standalone CI',
    keyBenefits: [
      'Lump-sum payout on diagnosis of covered major critical illnesses (cancer, cardiac, stroke, etc.)',
      'Proceeds can fund treatment, recovery, or household EMIs',
      'Complements standard indemnity health insurance'
    ],
    majorExclusions: [
      'Diagnosis within initial 90-day waiting period',
      'Death before survival period (typically 30 days)'
    ],
    additionalBenefits: 'Second medical opinion & tax deduction under Sec 80D',
    claimSettlementNote: 'Verify exact list of covered illnesses & survival period on insurer site',
    officialUrl: 'https://www.bajajallianz.com/health-insurance/critical-illness-insurance.html'
  },
  {
    id: 'plan-icici-motor',
    provider: 'ICICI Lombard',
    policyName: 'Comprehensive Private Car / Two-Wheeler Package',
    category: 'Vehicle Insurance',
    policyType: 'Own Damage + Mandatory Third-Party',
    entryAge: 'Registered Vehicle Owners (India)',
    coverageAmount: 850000,
    coverageLabel: 'Based on Vehicle IDV + Unlimited TP Injury',
    indicativePremium: 11500,
    premiumLabel: 'Indicative ~₹6,500 – ₹22,000/yr (depends on IDV & NCB)',
    policyDuration: '1 Year (3 yrs TP for new cars)',
    paymentFrequency: 'Yearly',
    waitingPeriod: 'Zero waiting period once inspected',
    roomRentLimit: 'N/A (Motor Insurance)',
    copayment: 'Compulsory deductible (₹1,000–₹2,000)',
    preExistingCoverage: 'Pre-existing vehicle damage excluded',
    renewalConditions: 'Annual renewal with No Claim Bonus (20%–50%) transfer',
    keyBenefits: [
      'Covers own-vehicle accident damage, fire, theft, and natural calamities',
      'Mandatory Third-Party legal liability protection under Motor Vehicles Act',
      'Zero Depreciation, Engine Protect & Roadside Assistance add-ons'
    ],
    majorExclusions: [
      'Driving without valid licence or under influence of alcohol/drugs',
      'Normal wear & tear, electrical/mechanical breakdown'
    ],
    additionalBenefits: 'Cashless repairs across authorized garage network',
    claimSettlementNote: 'Check cashless garage network & IDV calculator on ICICI Lombard portal',
    officialUrl: 'https://www.icicilombard.com/motor-insurance/car-insurance'
  },
  {
    id: 'plan-sbi-home',
    provider: 'SBI General Insurance',
    policyName: 'Bharat Griha Raksha Home Insurance',
    category: 'Home Insurance',
    policyType: 'Structure + Household Contents',
    entryAge: 'Homeowners & Tenants',
    coverageAmount: 5000000,
    coverageLabel: '₹10 Lakh – ₹5 Cr+ (Reconstruction Value)',
    indicativePremium: 4500,
    premiumLabel: 'Indicative ~₹2,500 – ₹8,000/yr',
    policyDuration: '1 – 10 Years',
    paymentFrequency: 'Single / Multi-Year',
    waitingPeriod: 'Immediate commencement',
    roomRentLimit: 'N/A (Property Insurance)',
    copayment: 'Standard policy excess per claim',
    preExistingCoverage: 'Covers insured sudden perils post policy start',
    renewalConditions: 'Annual or long-term renewal',
    keyBenefits: [
      'IRDAI-standardized protection against fire, flood, earthquake, storm, and burglary',
      'Covers both physical building structure and household contents',
      'Optional rent-for-alternative-accommodation benefit'
    ],
    majorExclusions: [
      'Willful negligence, normal wear & tear, war risks',
      'Cash/bullion/jewelry unless specifically declared under valuables'
    ],
    additionalBenefits: 'Underinsurance waiver up to statutory limits',
    claimSettlementNote: 'Verify IRDAI Bharat Griha Raksha terms on SBI General portal',
    officialUrl: 'https://www.sbigeneral.in/home-insurance'
  },
  {
    id: 'plan-travel-tata',
    provider: 'Tata AIG General Insurance',
    policyName: 'Travel Guard Overseas Protection',
    category: 'Travel Insurance',
    policyType: 'International / Domestic Trip',
    entryAge: '6 Months – 70+ Years',
    coverageAmount: 4200000,
    coverageLabel: '$50,000 – $500,000 (USD Medical/Trip)',
    indicativePremium: 2400,
    premiumLabel: 'Indicative ~₹1,200 – ₹4,500 per trip (destination dependent)',
    policyDuration: 'Per Trip (1 – 180 Days) / Annual Multi-Trip',
    paymentFrequency: 'One-Time per Trip',
    waitingPeriod: 'Starts on departure date',
    roomRentLimit: 'Covered per overseas medical schedule',
    copayment: 'Deductible per claim (typically $50–$100)',
    preExistingCoverage: 'Life-threatening acute emergency only (per policy terms)',
    renewalConditions: 'Trip-based / annual extension',
    keyBenefits: [
      'Emergency overseas hospitalization & medical evacuation',
      'Baggage delay/loss, flight cancellation, and passport loss cover',
      'Schengen-compliant coverage certificates'
    ],
    majorExclusions: [
      'Travelling against medical advice or non-emergency pre-existing care',
      'Adventure sports unless specific rider opted'
    ],
    additionalBenefits: '24x7 global emergency assistance helpline',
    claimSettlementNote: 'Confirm country-specific visa coverage rules on Tata AIG portal',
    officialUrl: 'https://www.tataaia.com/'
  }
];
