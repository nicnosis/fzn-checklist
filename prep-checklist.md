# Fusion Academy Prep Checklist Generator

This project generates weekly prep checklists from the Fusion Academy teacher calendar webpage.

## Data Structure Overview

The calendar webpage contains appointment blocks with this HTML structure:

```html
<div class="appointment-block scheduled"> <!-- Can be .scheduled, .sub, .tentative, .hold, etc. -->
  <div class="student-name">armando Ramirez</div>
  <div class="class-name">MS Math Course 2 Semester 1</div>
  <div class="curriculum-level">Middle School</div>
  <div class="session-number">4/30</div>
  <div class="type-of-session">C</div> <!-- C = Class, T = Tutoring/Mentoring -->
</div>
```

## Parsing Rules

### 1. Session Type Detection
- **Primary grouping**: Group by `.type-of-session` value first
  - `C` = Classes
  - `T` = Tutoring and Mentoring
- All output must be separated into these two main sections with H2 headers

### 2. Substitute Session Detection
- Check if appointment block has `.sub` class
- If `.sub` class exists, prefix class name with `[SUB] `
- Example: `[SUB] US History` instead of `US History`

### 3. Student + Class Grouping
- **Secondary grouping**: Group by unique combination of `studentName + className`
- This ensures students with multiple different classes get separate entries
- Example: "Gabriel M - Pre-Calculus" and "Gabriel M - Lead Mentoring" are separate entries

### 4. Date Parsing
- Date headers are in format: "Tue 26", "Wed 27", etc.
- Parse to extract day name and date number
- Add month information by inferring from current date
- If date is much smaller than current date (>7 days difference), assume next month
- Output format: `Tue 8/26`, `Wed 8/27`

### 5. Time Calculation
- Times are calculated from CSS `top` position using `PIXELS_PER_HOUR = 55`
- Convert to 12-hour format with AM/PM
- Example: `10:30 AM`, `2:30 PM`

## Output Format

### Structure
```
PREP: WEEK OF [Date Range]

## Tutoring and Mentoring

Student Name - Class Name
- [ ] Session [session/total] - [Day Month/Date] @ [Time]
.

## Classes

Student Name - Class Name  
- [ ] Session [session/total] - [Day Month/Date] @ [Time]
.
```

### Sorting Rules
1. **Primary**: Group by session type (T before C)
2. **Secondary**: Sort by student name alphabetically
3. **Tertiary**: Sort by class name alphabetically (for same student)
4. **Quaternary**: Within each student-class group, sort sessions by:
   - Date first (chronological)
   - Time second (chronological)

### Example Output
```
PREP: WEEK OF Aug 26 - 30, 2024

## Tutoring and Mentoring

Leonardo DiCaprio - Lead Mentoring
- [ ] Session 1/1 - Fri 8/29 @ 11:30 AM
.

Taylor Swift - Prepaid Tutoring and Mentoring (SAT Test Prep) 40 Pack
- [ ] Session 3/25 - Tue 8/26 @ 11:30 AM
- [ ] Session 4/25 - Thu 8/28 @ 11:30 AM
.

## Classes

Leonardo DiCaprio - Pre-Calculus Semester 1
- [ ] Session 3/30 - Mon 8/25 @ 2:30 PM
- [ ] Session 4/30 - Wed 8/27 @ 2:30 PM
.

Taylor Swift - [SUB] Algebra I
- [ ] Session 9/20 - Tue 8/26 @ 8:30 AM
- [ ] Session 8/20 - Thu 8/28 @ 8:30 AM
.
```

## Implementation Notes

### Key Selectors
- Calendar container: `.weekly-schedule-calendar-custom`
- Date headers: `.weekly-schedule-calendar-custom .top-header > div`
- Week range: `.date-pager .date`
- Appointment blocks: `.appointment-block:has(.student-name)`

### Critical Requirements
- **Never mix sessions from different classes under one student entry**
- **Always maintain student name alphabetical order across all sections**
- **Always include month in date display (not just day name and date)**
- **Always sort sessions within each group chronologically**
- **Always separate T and C session types into distinct sections**

### Error Handling
- Default to session type 'C' if `.type-of-session` is missing
- Use fallback date format if parsing fails
- Handle missing elements gracefully

## Files

- `makeChecklist.js` - Main script with jQuery dependencies
- `bookmarklet.js` - Single-line bookmarklet version  
- `browser-extension/` - Chrome extension version
  - `manifest.json` - Extension manifest
  - `background.js` - Background script
  - `content.js` - Content script (vanilla JS, no jQuery)

## Usage

The script copies the formatted checklist to clipboard and shows success/error alerts.