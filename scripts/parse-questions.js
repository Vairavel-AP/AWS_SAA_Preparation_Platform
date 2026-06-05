/**
 * parse-questions.js
 * 
 * Parses the AWS SAA-C03 PDF + TXT files and imports all questions into MongoDB.
 * 
 * Usage:
 *   cd scripts
 *   node parse-questions.js
 * 
 * Prerequisites:
 *   - MongoDB running
 *   - PDF file at: ../data/AWS_Certified_Solutions_Architect_Associate_SAA-C03.pdf
 *   - TXT file at: ../data/AWS_SAA-03_Solution.txt
 *   - Run: npm install mongoose dotenv pdf-parse
 */

require('dotenv').config({ path: '../backend/.env' });
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// ── Topic detection keywords ──
const TOPIC_KEYWORDS = {
  'S3 / Storage': ['Amazon S3', 'S3 bucket', 'S3 Glacier', 'EBS volume', 'Amazon EFS', 'FSx', 'Storage Gateway', 'AWS Snowball', 'DataSync', 'S3 Transfer Acceleration', 'Elastic Block Store', 'Elastic File System'],
  'EC2 / Compute': ['Amazon EC2', 'EC2 instance', 'Auto Scaling', 'Launch Template', 'Spot Instance', 'Reserved Instance', 'On-Demand', 'Elastic IP', 'AMI', 'instance type'],
  'Networking / VPC': ['Amazon VPC', 'VPC', 'subnet', 'Route 53', 'Amazon CloudFront', 'Direct Connect', 'AWS VPN', 'NAT Gateway', 'Internet Gateway', 'VPC endpoint', 'Transit Gateway', 'Application Load Balancer', 'Network Load Balancer', 'ALB', 'NLB', 'Elastic Load'],
  'Database': ['Amazon RDS', 'Amazon Aurora', 'Amazon DynamoDB', 'Amazon ElastiCache', 'Amazon Redshift', 'Amazon Neptune', 'DocumentDB', 'read replica', 'Multi-AZ'],
  'Serverless / Lambda': ['AWS Lambda', 'Amazon API Gateway', 'AWS Step Functions', 'Amazon EventBridge', 'AWS Fargate', 'Amazon ECS', 'Amazon EKS', 'serverless'],
  'Messaging / Queuing': ['Amazon SQS', 'Amazon SNS', 'Amazon Kinesis', 'Amazon MSK', 'FIFO queue', 'dead-letter queue'],
  'Security / IAM': ['AWS IAM', 'IAM role', 'IAM policy', 'AWS KMS', 'AWS Secrets Manager', 'AWS WAF', 'AWS Shield', 'Amazon GuardDuty', 'Amazon Macie', 'AWS Organizations', 'Service Control Policy', 'SCP', 'MFA'],
  'Migration': ['AWS DMS', 'AWS Database Migration', 'AWS Snowball', 'AWS DataSync', 'Migration Hub', 'Server Migration', 'AWS Snowmobile'],
  'Monitoring / Logging': ['Amazon CloudWatch', 'AWS CloudTrail', 'AWS Config', 'AWS Trusted Advisor', 'AWS X-Ray', 'VPC Flow Logs', 'CloudWatch Logs'],
  'Cost Optimization': ['cost', 'Savings Plan', 'cost-effective', 'least expensive', 'cheapest', 'cost-efficient', 'pricing', 'Reserved Instance', 'Spot Instance'],
  'High Availability / DR': ['Multi-AZ', 'failover', 'disaster recovery', 'pilot light', 'warm standby', 'RTO', 'RPO', 'cross-Region', 'high availability', 'fault-tolerant'],
};

function detectTopic(text) {
  const lowerText = text.toLowerCase();
  const scores = {};

  for (const [topic, keywords] of Object.entries(TOPIC_KEYWORDS)) {
    scores[topic] = keywords.filter(kw => lowerText.includes(kw.toLowerCase())).length;
  }

  const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 ? best[0] : 'General';
}

function detectDifficulty(text) {
  const lower = text.toLowerCase();
  // Multi-service architecture = harder
  const serviceCount = Object.values(TOPIC_KEYWORDS).flat()
    .filter(kw => lower.includes(kw.toLowerCase())).length;
  if (serviceCount >= 4) return 'hard';
  if (serviceCount >= 2) return 'medium';
  return 'easy';
}

// Parse the TXT answer file
function parseTxtFile(txtPath) {
  const content = fs.readFileSync(txtPath, 'utf-8');
  const blocks = content.split(/\n(?=\d+\])/);

  const parsed = {};

  for (const block of blocks) {
    const match = block.match(/^(\d+)\](.*)/s);
    if (!match) continue;

    const qNum = parseInt(match[1]);
    const rest = match[2].trim();

    // Find the answer line (usually contains A., B., C., D. as the answer)
    const answerMatch = rest.match(/\bCorrect\s+[Aa]nswer[:\s]+([A-D])\b/i)
      || rest.match(/^([A-D])\.\s/m)
      || rest.match(/Answer:\s*([A-D])/i);

    const correctAnswer = answerMatch ? answerMatch[1].toUpperCase() : null;

    parsed[qNum] = {
      questionNumber: qNum,
      rawText: rest,
      correctAnswer,
      storedExplanation: rest.slice(0, 2000), // First 2000 chars as explanation
    };
  }

  return parsed;
}

// Parse PDF text (extracted by pdftotext)
function parsePdfText(pdfTextPath) {
  const content = fs.readFileSync(pdfTextPath, 'utf-8');
  const questions = [];

  // Split by "Question #N"
  const blocks = content.split(/(?=^Question #\d+$)/m);

  for (const block of blocks) {
    const headerMatch = block.match(/^Question #(\d+)$/m);
    if (!headerMatch) continue;

    const qNum = parseInt(headerMatch[1]);
    const lines = block.split('\n').filter(l => l.trim());

    // Extract question text (between header and first option)
    const optionStartIdx = lines.findIndex(l => /^[A-D]\.\s/.test(l.trim()));
    if (optionStartIdx === -1) continue;

    const questionLines = lines.slice(1, optionStartIdx);
    const questionText = questionLines.join(' ').trim();

    // Extract options
    const options = [];
    let currentOption = null;

    for (let i = optionStartIdx; i < lines.length; i++) {
      const line = lines[i].trim();
      const optMatch = line.match(/^([A-D])\.\s+(.*)/);
      if (optMatch) {
        if (currentOption) options.push(currentOption);
        currentOption = { key: optMatch[1], text: optMatch[2] };
      } else if (currentOption && line && !line.startsWith('Question #')) {
        currentOption.text += ' ' + line;
      }
    }
    if (currentOption) options.push(currentOption);

    if (options.length >= 2 && questionText.length > 10) {
      questions.push({ questionNumber: qNum, questionText, options });
    }
  }

  return questions;
}

async function importQuestions() {
  const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/awsprep';
  await mongoose.connect(MONGODB_URI);
  console.log('✅ Connected to MongoDB\n');

  // Define inline schema for script
  const questionSchema = new mongoose.Schema({
    questionNumber: { type: Number, unique: true },
    questionText: String,
    options: [{ key: String, text: String }],
    correctAnswer: String,
    storedExplanation: String,
    aiExplanation: String,
    topic: String,
    difficulty: String,
    tags: [String],
    source: String,
    reportCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  }, { timestamps: true, collection: 'questions' });

  const Question = mongoose.models.Question || mongoose.model('Question', questionSchema);

  // ── File paths — update these if needed ──
  const PDF_TEXT_PATH = path.join(__dirname, '../data/questions.txt');
  const TXT_PATH = path.join(__dirname, '../data/AWS_SAA-03_Solution.txt');

  console.log('📖 Parsing answer file...');
  const answerMap = parseTxtFile(TXT_PATH);
  console.log(`   Found answers for ${Object.keys(answerMap).length} questions\n`);

  let pdfQuestions = [];
  if (fs.existsSync(PDF_TEXT_PATH)) {
    console.log('📖 Parsing PDF text...');
    pdfQuestions = parsePdfText(PDF_TEXT_PATH);
    console.log(`   Found ${pdfQuestions.length} questions in PDF\n`);
  } else {
    console.log('⚠️  PDF text not found. Run: pdftotext AWS_Certified...pdf ../data/questions.txt\n');
  }

  let inserted = 0, updated = 0, skipped = 0;

  // Import PDF questions (with full option text)
  for (const q of pdfQuestions) {
    const answer = answerMap[q.questionNumber];
    if (!answer?.correctAnswer) { skipped++; continue; }

    const topic = detectTopic(q.questionText + ' ' + q.options.map(o => o.text).join(' '));
    const difficulty = detectDifficulty(q.questionText);

    const doc = {
      questionNumber: q.questionNumber,
      questionText: q.questionText,
      options: q.options,
      correctAnswer: answer.correctAnswer,
      storedExplanation: answer.storedExplanation,
      topic,
      difficulty,
      source: 'pdf',
      isActive: true,
    };

    const result = await Question.updateOne(
      { questionNumber: q.questionNumber },
      { $setOnInsert: doc },
      { upsert: true }
    );

    if (result.upsertedCount > 0) inserted++;
    else updated++;
  }

  // Import answer-only questions (not in PDF)
  const pdfNums = new Set(pdfQuestions.map(q => q.questionNumber));
  for (const [qNum, answer] of Object.entries(answerMap)) {
    if (pdfNums.has(parseInt(qNum))) continue;
    if (!answer.correctAnswer) continue;

    const topic = detectTopic(answer.rawText);

    const doc = {
      questionNumber: parseInt(qNum),
      questionText: answer.rawText.slice(0, 500),
      options: [],
      correctAnswer: answer.correctAnswer,
      storedExplanation: answer.storedExplanation,
      topic,
      difficulty: 'medium',
      source: 'txt',
      isActive: true,
    };

    const result = await Question.updateOne(
      { questionNumber: parseInt(qNum) },
      { $setOnInsert: doc },
      { upsert: true }
    );

    if (result.upsertedCount > 0) inserted++;
  }

  console.log(`✅ Import complete!`);
  console.log(`   Inserted: ${inserted}`);
  console.log(`   Updated:  ${updated}`);
  console.log(`   Skipped:  ${skipped}`);

  const total = await Question.countDocuments();
  console.log(`   Total in DB: ${total}`);

  await mongoose.disconnect();
}

importQuestions().catch(err => {
  console.error('Import failed:', err);
  process.exit(1);
});
