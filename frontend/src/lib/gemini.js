import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY);

export const mapColumnsWithAI = async (headers, sampleData) => {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

  const prompt = `
    You are a data mapping assistant for ForgeTrack, an attendance system.
    I have a CSV with the following headers: ${JSON.stringify(headers)}
    And sample data (first 3 rows): ${JSON.stringify(sampleData)}

    Your task:
    1. Map each source header to one of our target fields: student_name, usn, email, admission_number, branch_code, date, attendance_status, or IGNORE.
    2. Detect if the layout is PIVOTED (dates are column headers) or SINGLE-SESSION (one row per student-date pair).
    3. Detect the date format used (e.g., DD/MM/YY, YYYY-MM-DD).
    4. Detect the attendance convention (e.g., TRUE/FALSE, P/A, 1/0).

    Return ONLY a JSON object like this:
    {
      "mapping": { "Source Header": "target_field" },
      "isPivoted": boolean,
      "dateFormat": "string",
      "attendanceConvention": "string"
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

export const analyzeAnomalies = async (rows, existingStudents) => {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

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
