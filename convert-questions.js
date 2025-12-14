const fs = require('fs');
const path = require('path');

// Read the original questions file
const inputFile = path.join(__dirname, 'allQuestions.json');
const outputFile = path.join(__dirname, 'questions-array.json');

try {
  // Read the JSON file
  const rawData = fs.readFileSync(inputFile, 'utf8');
  const questionsObject = JSON.parse(rawData);

  // Convert object to array of question objects
  const questionsArray = Object.entries(questionsObject).map(([question, answers]) => ({
    question: question,
    answers: answers
  }));

  // Write the converted data to a new file
  fs.writeFileSync(outputFile, JSON.stringify(questionsArray, null, 2), 'utf8');

  console.log(`✅ Successfully converted ${questionsArray.length} questions!`);
  console.log(`📄 Output saved to: ${outputFile}`);
  console.log(`\nSample output (first question):`);
  console.log(JSON.stringify(questionsArray[0], null, 2));

} catch (error) {
  console.error('❌ Error converting questions:', error.message);
  process.exit(1);
}
