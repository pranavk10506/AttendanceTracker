import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY, { apiVersion: 'v1' });

export const mapColumnsWithAI = async (headers, sampleData) => {
  const model = genAI.getGenerativeModel({ model: 'gemini-3.1-pro-preview' });

  const prompt = `
    You are a data mapping assistant for ForgeTrack, an attendance system.
    I have a spreadsheet with the following headers: ${JSON.stringify(headers)}
    And sample data (first 3 rows): ${JSON.stringify(sampleData)}

    Your task:
    1. Map each source header to one of our target fields: student_name, usn, email, admission_number, branch_code, date, attendance_status, or IGNORE.
    2. Detect if the layout is PIVOTED (dates are column headers) or SINGLE-SESSION (one row per student-date pair).
    3. Detect the date format used (e.g., DD/MM/YY, YYYY-MM-DD).
    4. Detect the attendance convention (e.g., TRUE/FALSE, P/A, 1/0, tick marks).
    5. Identify which headers look like they SHOULD be dates but are currently just numbers or labels (e.g., "Session 1", "45871" which is an Excel date).

    Return ONLY a JSON object like this:
    {
      "mapping": { "Source Header": "target_field" },
      "isPivoted": boolean,
      "dateFormat": "string",
      "attendanceConvention": "string",
      "missingDates": boolean // true if some date headers are labels like "Session 1"
    }
  `;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const cleanJson = text.replace(/```json|```/g, '').trim();
    return JSON.parse(cleanJson);
  } catch (error) {
    console.error('Gemini Mapping Error:', error);
    throw error;
  }
};

export const suggestMissingDates = async (headers, scheduleInfo, startDate = '2025-08-04') => {
  const model = genAI.getGenerativeModel({ model: 'gemini-3.1-pro-preview' });

  const prompt = `
    I have a spreadsheet where session headers are missing specific dates. 
    Headers: ${JSON.stringify(headers)}
    Program Start Date: ${startDate}
    User's Schedule Info: "${scheduleInfo}" (e.g., "Mondays and Thursdays")

    Your task:
    1. Map each header to a specific YYYY-MM-DD date based on the schedule and start date.
    2. Ensure dates are sequential and follow the provided weekly schedule.

    Return ONLY a JSON object:
    {
      "dateMapping": { "Header Label": "YYYY-MM-DD" }
    }
  `;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const cleanJson = text.replace(/```json|```/g, '').trim();
    return JSON.parse(cleanJson);
  } catch (error) {
    console.error('Gemini Date Suggestion Error:', error);
    return { dateMapping: {} };
  }
};

export const detectOverlapAndReason = async (fileDates, existingSessions) => {
  const model = genAI.getGenerativeModel({ model: 'gemini-3.1-pro-preview' });

  const prompt = `
    I am importing attendance data. 
    Dates in current file: ${JSON.stringify(fileDates)}
    Existing sessions in Database: ${JSON.stringify(existingSessions.map(s => ({ date: s.date, topic: s.topic })))}

    Your task:
    1. Identify exact date overlaps.
    2. Provide reasoning on whether the user should:
       - "SKIP": The database already has this data and it looks complete.
       - "OVERWRITE": The file data looks more recent or detailed.
       - "MERGE": Keep both or prompt for specific cells.
    
    Return ONLY a JSON object:
    {
      "overlaps": [
        { "date": "YYYY-MM-DD", "recommendation": "SKIP|OVERWRITE|MERGE", "reason": "string" }
      ],
      "summary": "string"
    }
  `;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const cleanJson = text.replace(/```json|```/g, '').trim();
    return JSON.parse(cleanJson);
  } catch (error) {
    console.error('Gemini Overlap Analysis Error:', error);
    return { overlaps: [], summary: "Could not analyze overlaps." };
  }
};

export const analyzeAnomalies = async (rows, existingStudents) => {
  const model = genAI.getGenerativeModel({ model: 'gemini-3.1-pro-preview' });

  const prompt = `
    You are a data validation assistant for ForgeTrack. 
    I have a list of attendance records from a CSV that have warnings (e.g., student name doesn't match database).
    
    Existing Students in Database: ${JSON.stringify(existingStudents.map(s => ({ id: s.id, name: s.name, usn: s.usn })))}
    
    Rows with warnings: ${JSON.stringify(rows)}

    Your task:
    1. For each row with a name mismatch, suggest the closest matching student from the database.
    2. Identify if any row looks like a summary row (e.g., "Total", "Average") and should be ignored.
    3. Flag any dates that seem out of range (Program start: 2025-08-04).

    Return ONLY a JSON array of objects:
    [
      {
        "rowIndex": number,
        "suggestion": "name_or_IGNORE",
        "reason": "string",
        "confidence": number (0-1)
      }
    ]
  `;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const cleanJson = text.replace(/```json|```/g, '').trim();
    return JSON.parse(cleanJson);
  } catch (error) {
    console.error('Gemini Anomaly Analysis Error:', error);
    return [];
  }
};
