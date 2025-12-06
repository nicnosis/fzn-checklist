// Parse date header to extract month and date information
function parseDateInfo(dateHeader) {
    // Handle formats like "Tue 26", "Wed 27", etc.
    const match = dateHeader.match(/(\w{3})\s+(\d+)/);
    if (match) {
        const dayName = match[1];
        const date = parseInt(match[2]);
        
        // Get current month (assuming we're always dealing with current/next month)
        const now = new Date();
        let month = now.getMonth() + 1; // 1-based month
        
        // If date is much smaller than current date, assume next month
        if (date < now.getDate() - 7) {
            month = month === 12 ? 1 : month + 1;
        }
        
        return {
            dayName,
            date,
            month,
            sortKey: date + (month * 100), // For sorting: month*100 + date
            displayDate: `${dayName} ${month}/${date}`
        };
    }
    
    // Fallback for unexpected formats
    return {
        dayName: 'Unknown',
        date: 0,
        month: 0,
        sortKey: 0,
        displayDate: dateHeader
    };
}

function makeChecklist() {
    const appointments = [];
    const PIXELS_PER_HOUR = 55;
    const CALENDAR_START_HOUR = 0;

    const dateHeaders = {};
    const headerElements = document.querySelectorAll('.weekly-schedule-calendar-custom .top-header > div');
    headerElements.forEach((element, index) => {
        const headerText = element.textContent.trim();
        dateHeaders[index] = headerText;
    });

    // --- Using the Full Date Range from the Pager ---
    const weekRangeElement = document.querySelector('.date-pager .date');
    const weekRange = weekRangeElement ? weekRangeElement.textContent.trim() : 'Unknown Week';
    const weekRangeTitle = `PREP: WEEK OF ${weekRange}`;

    const appointmentBlocks = document.querySelectorAll('.weekly-schedule-calendar-custom .body .appointment-block');
    appointmentBlocks.forEach(appointmentBlock => {
        const studentNameEl = appointmentBlock.querySelector('.student-name');
        const classNameEl = appointmentBlock.querySelector('.class-name');
        const sessionNumberEl = appointmentBlock.querySelector('.session-number');
        const typeOfSessionEl = appointmentBlock.querySelector('.type-of-session');
        
        if (!studentNameEl || !classNameEl) return;
        
        const studentName = studentNameEl.textContent.trim();
        const className = classNameEl.textContent.trim();
        const sessionNumber = sessionNumberEl ? sessionNumberEl.textContent.trim() : '';
        const typeOfSession = typeOfSessionEl ? typeOfSessionEl.textContent.trim() : 'C';
        
        // Check if this is a substitute session
        const isSubstitute = appointmentBlock.classList.contains('sub');
        const displayClassName = isSubstitute ? `[SUB] ${className}` : className;
        
        const topPosition = parseFloat(appointmentBlock.parentElement.style.top);
        const hoursFromTop = topPosition / PIXELS_PER_HOUR;
        const hour = Math.floor(hoursFromTop + CALENDAR_START_HOUR);
        const minutes = Math.round(((hoursFromTop + CALENDAR_START_HOUR) % 1) * 60);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const displayHour = hour % 12 === 0 ? 12 : hour % 12;
        const displayMinutes = minutes < 10 ? '0' + minutes : minutes;
        const sessionTime = `${displayHour}:${displayMinutes} ${ampm}`;
        
        const dayWrapper = appointmentBlock.closest('.day-wrapper');
        const dayIndex = dayWrapper ? parseInt(dayWrapper.className.split(' ').find(c => c.startsWith('day-wrapper-')).split('-')[2]) : 0;
        const rawDateInfo = dateHeaders[dayIndex] || 'Unknown Day';
        
        // Parse the date information
        const dateInfo = parseDateInfo(rawDateInfo);

        // Create unique key for student + class combination within session type
        const studentClassKey = `${studentName}|||${displayClassName}`;
        
        appointments.push({
            studentName,
            className: displayClassName,
            studentClassKey,
            sessionNumber,
            typeOfSession,
            dateInfo,
            time: sessionTime,
            // Create sorting keys
            timeSortKey: hour * 60 + minutes, // minutes from midnight
        });
    });

    // Group appointments by session type first, then by student+class combination
    const groupedByType = {
        'T': {}, // Tutoring/Mentoring
        'C': {}  // Classes
    };

    appointments.forEach(appt => {
        const sessionType = appt.typeOfSession || 'C'; // Default to 'C' if not found
        const typeGroup = groupedByType[sessionType] || {};
        
        if (!typeGroup[appt.studentClassKey]) {
            typeGroup[appt.studentClassKey] = {
                studentName: appt.studentName,
                className: appt.className,
                sessions: []
            };
        }
        typeGroup[appt.studentClassKey].sessions.push({
            sessionNumber: appt.sessionNumber,
            dateInfo: appt.dateInfo,
            time: appt.time,
            timeSortKey: appt.timeSortKey
        });
        
        groupedByType[sessionType] = typeGroup;
    });

    // Sort sessions within each group by date, then by time
    Object.values(groupedByType).forEach(typeGroup => {
        Object.values(typeGroup).forEach(group => {
            group.sessions.sort((a, b) => {
                // First sort by date
                if (a.dateInfo.sortKey !== b.dateInfo.sortKey) {
                    return a.dateInfo.sortKey - b.dateInfo.sortKey;
                }
                // Then sort by time
                return a.timeSortKey - b.timeSortKey;
            });
        });
    });

    let checklist = `${weekRangeTitle}\n\n`;

    // Add Tutoring and Mentoring section
    if (Object.keys(groupedByType['T']).length > 0) {
        checklist += `## Tutoring and Mentoring\n\n`;
        
        // Convert to array and sort by student name, then by class name
        const sortedTutoring = Object.values(groupedByType['T']).sort((a, b) => {
            const nameComparison = a.studentName.localeCompare(b.studentName);
            if (nameComparison !== 0) return nameComparison;
            return a.className.localeCompare(b.className);
        });

        sortedTutoring.forEach(group => {
            checklist += `${group.studentName} - ${group.className}\n`;
            group.sessions.forEach(session => {
                checklist += `- [ ] Session ${session.sessionNumber} - ${session.dateInfo.displayDate} @ ${session.time}\n`;
            });
            checklist += ".\n\n";
        });
    }

    // Add Classes section
    if (Object.keys(groupedByType['C']).length > 0) {
        checklist += `## Classes\n\n`;
        
        // Convert to array and sort by student name, then by class name
        const sortedClasses = Object.values(groupedByType['C']).sort((a, b) => {
            const nameComparison = a.studentName.localeCompare(b.studentName);
            if (nameComparison !== 0) return nameComparison;
            return a.className.localeCompare(b.className);
        });

        sortedClasses.forEach(group => {
            checklist += `${group.studentName} - ${group.className}\n`;
            group.sessions.forEach(session => {
                checklist += `- [ ] Session ${session.sessionNumber} - ${session.dateInfo.displayDate} @ ${session.time}\n`;
            });
            checklist += ".\n\n";
        });
    }

    navigator.clipboard.writeText(checklist).then(() => {
        alert('Checklist copied to clipboard!');
    }).catch(err => {
        console.error('Failed to copy: ', err);
        // Fallback method
        const textArea = document.createElement("textarea");
        textArea.value = checklist;
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        
        try {
            document.execCommand('copy');
            alert('Checklist copied to clipboard!');
        } catch (e) {
            alert('Failed to copy. Check console for output.');
            console.log(checklist);
        }
        
        document.body.removeChild(textArea);
    });
}

// Listen for messages from the background script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "generateChecklist") {
        makeChecklist();
    }
});