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
    const headerElements = $('.weekly-schedule-calendar-custom .top-header > div');
    headerElements.each(function(index) {
        const headerText = $(this).text().trim();
        dateHeaders[index] = headerText;
    });

    // --- Using the Full Date Range from the Pager ---
    const weekRange = $('.date-pager .date').text().trim();
    const weekRangeTitle = `PREP: WEEK OF ${weekRange}`;

    $('.weekly-schedule-calendar-custom .body .appointment-block:has(.student-name)').each(function() {
        const $appointmentBlock = $(this);
        const studentName = $appointmentBlock.find('.student-name').text().trim();
        const className = $appointmentBlock.find('.class-name').text().trim();
        const sessionNumber = $appointmentBlock.find('.session-number').text().trim();
        const typeOfSession = $appointmentBlock.find('.type-of-session').text().trim();
        
        // Check if this is a substitute session
        const isSubstitute = $appointmentBlock.hasClass('sub');
        const displayClassName = isSubstitute ? `[SUB] ${className}` : className;
        
        const topPosition = parseFloat($appointmentBlock.parent().css('top'));
        const hoursFromTop = topPosition / PIXELS_PER_HOUR;
        const hour = Math.floor(hoursFromTop + CALENDAR_START_HOUR);
        const minutes = Math.round(((hoursFromTop + CALENDAR_START_HOUR) % 1) * 60);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const displayHour = hour % 12 === 0 ? 12 : hour % 12;
        const displayMinutes = minutes < 10 ? '0' + minutes : minutes;
        const sessionTime = `${displayHour}:${displayMinutes} ${ampm}`;
        const dayWrapper = $appointmentBlock.closest('.day-wrapper');
        const dayIndex = parseInt(dayWrapper.attr('class').split(' ').find(c => c.startsWith('day-wrapper-')).split('-')[2]);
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
        'C': {}, // Classes
        'M': {}  // Mastery sessions
    };

    appointments.forEach(appt => {
        const sessionType = appt.typeOfSession || 'C'; // Default to 'C' if not found
        
        // Initialize the type group if it doesn't exist (for safety)
        if (!groupedByType[sessionType]) {
            groupedByType[sessionType] = {};
        }
        
        const typeGroup = groupedByType[sessionType];
        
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

    // Add Mastery section
    if (Object.keys(groupedByType['M']).length > 0) {
        checklist += `## Mastery\n\n`;
        
        // Convert to array and sort by student name, then by class name
        const sortedMastery = Object.values(groupedByType['M']).sort((a, b) => {
            const nameComparison = a.studentName.localeCompare(b.studentName);
            if (nameComparison !== 0) return nameComparison;
            return a.className.localeCompare(b.className);
        });

        sortedMastery.forEach(group => {
            checklist += `${group.studentName} - ${group.className}\n`;
            group.sessions.forEach(session => {
                checklist += `- [ ] Session ${session.sessionNumber} - ${session.dateInfo.displayDate} @ ${session.time}\n`;
            });
            checklist += ".\n\n";
        });
    }

    const textArea = document.createElement("textarea");
    textArea.value = checklist;
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
        const successful = document.execCommand('copy');
        if (successful) {
            alert('Checklist copied to clipboard.');
        } else {
            alert('Failed to copy. See console for backup.');
            console.log(checklist);
        }
    } catch (err) {
        alert('An error occurred. See console for details.');
        console.error(err);
        console.log(checklist);
    }

    document.body.removeChild(textArea);
}

// Call the function
makeChecklist();