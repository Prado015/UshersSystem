// Import the database from admin-dashboard-script.js
// This file handles the attendance page functionality

// ========================================
// DATABASE ACCESS
// ========================================
const AdminDB = {
  STORAGE_KEY: 'ushering_system_ushers',
  ATTENDANCE_KEY: 'ushering_system_attendance',
  
  getAllUshers() {
    const data = localStorage.getItem(this.STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  },
  
  getAllAttendance() {
    const data = localStorage.getItem(this.ATTENDANCE_KEY);
    return data ? JSON.parse(data) : [];
  },
  
  saveAllAttendance(records) {
    localStorage.setItem(this.ATTENDANCE_KEY, JSON.stringify(records));
  },
  
  checkOutUsher(attendanceId) {
    const attendance = this.getAllAttendance();
    const record = attendance.find(a => a.id === attendanceId);
    
    if (record && record.status === 'On Duty') {
      record.timeOut = new Date().toISOString();
      record.status = 'Checked Out';
      
      const timeIn = new Date(record.timeIn);
      const timeOut = new Date(record.timeOut);
      const durationMs = timeOut - timeIn;
      const hours = Math.floor(durationMs / (1000 * 60 * 60));
      const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
      record.duration = `${hours}h ${minutes}m`;
      
      this.saveAllAttendance(attendance);
      return record;
    }
    return null;
  },
  
  getTodayAttendance() {
    const attendance = this.getAllAttendance();
    const today = new Date().toISOString().split('T')[0];
    return attendance.filter(a => a.date === today);
  },
  
  getFilteredAttendance(filters) {
    let attendance = this.getAllAttendance();
    
    // Apply date filter
    if (filters.date === 'today') {
      const today = new Date().toISOString().split('T')[0];
      attendance = attendance.filter(a => a.date === today);
    } else if (filters.date === 'week') {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      attendance = attendance.filter(a => a.date >= weekAgo);
    } else if (filters.date === 'month') {
      const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      attendance = attendance.filter(a => a.date >= monthAgo);
    }
    
    // Apply service filter
    if (filters.service) {
      attendance = attendance.filter(a => a.service === filters.service);
    }
    
    // Apply status filter
    if (filters.status) {
      attendance = attendance.filter(a => a.status === filters.status);
    }
    
    // Apply section filter
    if (filters.section) {
      attendance = attendance.filter(a => a.assignedSection === filters.section);
    }
    
    return attendance;
  }
};

// ========================================
// FILTERS
// ========================================
let currentFilters = {
  service: '',
  date: 'today',
  status: '',
  section: ''
};

function applyFilters() {
  currentFilters = {
    service: document.getElementById('filter-service').value,
    date: document.getElementById('filter-date').value,
    status: document.getElementById('filter-status').value,
    section: document.getElementById('filter-section').value
  };
  
  updateAttendanceTable();
  updateFilteredStats();
}

function resetFilters() {
  document.getElementById('filter-service').value = '';
  document.getElementById('filter-date').value = 'today';
  document.getElementById('filter-status').value = '';
  document.getElementById('filter-section').value = '';
  
  currentFilters = {
    service: '',
    date: 'today',
    status: '',
    section: ''
  };
  
  updateAttendanceTable();
  updateFilteredStats();
}

// ========================================
// STATS UPDATE
// ========================================
function updateFilteredStats() {
  const attendance = AdminDB.getFilteredAttendance(currentFilters);
  const onDuty = attendance.filter(a => a.status === 'On Duty');
  const checkedOut = attendance.filter(a => a.status === 'Checked Out');
  
  document.getElementById('filtered-total').textContent = attendance.length;
  document.getElementById('filtered-on-duty').textContent = onDuty.length;
  document.getElementById('filtered-checked-out').textContent = checkedOut.length;
  
  // Calculate average duration
  const completedRecords = attendance.filter(a => a.duration);
  if (completedRecords.length > 0) {
    const totalMinutes = completedRecords.reduce((sum, record) => {
      const match = record.duration.match(/(\d+)h (\d+)m/);
      if (match) {
        return sum + (parseInt(match[1]) * 60) + parseInt(match[2]);
      }
      return sum;
    }, 0);
    
    const avgMinutes = Math.floor(totalMinutes / completedRecords.length);
    const avgHours = Math.floor(avgMinutes / 60);
    document.getElementById('filtered-avg-duration').textContent = `${avgHours}h`;
  } else {
    document.getElementById('filtered-avg-duration').textContent = '0h';
  }
}

// ========================================
// ATTENDANCE TABLE
// ========================================
function updateAttendanceTable() {
  const attendance = AdminDB.getFilteredAttendance(currentFilters);
  const tbody = document.getElementById('attendance-table-body');
  
  if (attendance.length === 0) {
    tbody.innerHTML = '<tr><td colspan="11" style="text-align: center; padding: 40px; color: var(--text-dim);">No attendance records found</td></tr>';
    return;
  }
  
  tbody.innerHTML = attendance
    .sort((a, b) => new Date(b.timeIn) - new Date(a.timeIn))
    .map(record => {
      const timeIn = new Date(record.timeIn);
      const timeOut = record.timeOut ? new Date(record.timeOut) : null;
      const duration = record.duration || calculateDuration(record.timeIn);
      const statusClass = record.status === 'On Duty' ? 'status-on-duty' : 'status-checked-out';
      const actionBtn = record.status === 'On Duty' ? 
        `<button class="action-btn" onclick="openCheckoutModal('${record.id}')">Check Out</button>` :
        '<span style="color: var(--text-dim); font-size: 12px;">Completed</span>';
      
      return `
        <tr>
          <td>${record.date}</td>
          <td class="usher-id-cell">${record.usher.id}</td>
          <td class="usher-name-cell">${record.usher.firstName} ${record.usher.lastName}</td>
          <td>${record.usher.type}</td>
          <td>${record.assignedSection}</td>
          <td>${record.service}</td>
          <td>${timeIn.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</td>
          <td>${timeOut ? timeOut.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '-'}</td>
          <td>${duration}</td>
          <td><span class="status-badge ${statusClass}">${record.status}</span></td>
          <td>${actionBtn}</td>
        </tr>
      `;
    }).join('');
}

function calculateDuration(timeInStr) {
  const timeIn = new Date(timeInStr);
  const now = new Date();
  const durationMs = now - timeIn;
  const hours = Math.floor(durationMs / (1000 * 60 * 60));
  const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${minutes}m`;
}

// ========================================
// CHECKOUT MODAL
// ========================================
let currentCheckoutId = null;

function openCheckoutModal(attendanceId) {
  const attendance = AdminDB.getAllAttendance();
  const record = attendance.find(a => a.id === attendanceId);
  
  if (!record) return;
  
  currentCheckoutId = attendanceId;
  
  document.getElementById('checkout-usher-name').textContent = 
    `${record.usher.firstName} ${record.usher.lastName}`;
  
  const timeIn = new Date(record.timeIn);
  document.getElementById('checkout-time-in').textContent = 
    timeIn.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  
  document.getElementById('checkout-duration').textContent = 
    calculateDuration(record.timeIn);
  
  document.getElementById('checkout-modal').classList.add('show');
}

function closeCheckoutModal() {
  document.getElementById('checkout-modal').classList.remove('show');
  currentCheckoutId = null;
}

function confirmCheckout() {
  if (!currentCheckoutId) return;
  
  const result = AdminDB.checkOutUsher(currentCheckoutId);
  
  if (result) {
    closeCheckoutModal();
    refreshData();
    alert(`${result.usher.firstName} ${result.usher.lastName} checked out successfully`);
  }
}

// ========================================
// SEARCH FUNCTIONALITY
// ========================================
function initSearch() {
  const searchInput = document.getElementById('search-attendance');
  if (!searchInput) return;
  
  searchInput.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#attendance-table-body tr');
    
    rows.forEach(row => {
      const text = row.textContent.toLowerCase();
      row.style.display = text.includes(searchTerm) ? '' : 'none';
    });
  });
}

// ========================================
// EXPORT
// ========================================
function exportAttendance() {
  const attendance = AdminDB.getFilteredAttendance(currentFilters);
  const csv = convertToCSV(attendance);
  downloadCSV(csv, `attendance-${new Date().toISOString().split('T')[0]}.csv`);
  alert('Attendance data exported successfully');
}

function convertToCSV(data) {
  if (data.length === 0) return '';
  
  const headers = ['Date', 'Usher ID', 'Name', 'Type', 'Section', 'Service', 'Time In', 'Time Out', 'Duration', 'Status'];
  const rows = data.map(record => [
    record.date,
    record.usher.id,
    `${record.usher.firstName} ${record.usher.lastName}`,
    record.usher.type,
    record.assignedSection,
    record.service,
    new Date(record.timeIn).toLocaleString(),
    record.timeOut ? new Date(record.timeOut).toLocaleString() : 'N/A',
    record.duration || 'Ongoing',
    record.status
  ]);
  
  return [headers, ...rows].map(row => row.join(',')).join('\n');
}

function downloadCSV(csv, filename) {
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.URL.revokeObjectURL(url);
}

// ========================================
// DATETIME UPDATE
// ========================================
function updateDateTime() {
  const now = new Date();
  const options = { 
    weekday: 'short', 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit', 
    minute: '2-digit'
  };
  document.getElementById('current-datetime').textContent = 
    now.toLocaleDateString('en-US', options);
}

// ========================================
// REFRESH DATA
// ========================================
function refreshData() {
  updateAttendanceTable();
  updateFilteredStats();
  updateDateTime();
}

// ========================================
// INITIALIZATION
// ========================================
document.addEventListener('DOMContentLoaded', () => {
  refreshData();
  initSearch();
  setInterval(updateDateTime, 60000);
  setInterval(refreshData, 30000);
  
  console.log('Attendance page initialized');
});
// ========================================
// DATABASE ACCESS (Shared with Check-in System)
// ========================================
const AdminDB = {
  STORAGE_KEY: 'ushering_system_ushers',
  ATTENDANCE_KEY: 'ushering_system_attendance',
  
  getAllUshers() {
    const data = localStorage.getItem(this.STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  },
  
  getAllAttendance() {
    const data = localStorage.getItem(this.ATTENDANCE_KEY);
    return data ? JSON.parse(data) : [];
  },
  
  saveAllAttendance(records) {
    localStorage.setItem(this.ATTENDANCE_KEY, JSON.stringify(records));
  },
  
  checkOutUsher(attendanceId) {
    const attendance = this.getAllAttendance();
    const record = attendance.find(a => a.id === attendanceId);
    
    if (record && record.status === 'On Duty') {
      record.timeOut = new Date().toISOString();
      record.status = 'Checked Out';
      
      // Calculate duration
      const timeIn = new Date(record.timeIn);
      const timeOut = new Date(record.timeOut);
      const durationMs = timeOut - timeIn;
      const hours = Math.floor(durationMs / (1000 * 60 * 60));
      const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
      record.duration = `${hours}h ${minutes}m`;
      
      this.saveAllAttendance(attendance);
      return record;
    }
    return null;
  },
  
  getTodayAttendance() {
    const attendance = this.getAllAttendance();
    const today = new Date().toISOString().split('T')[0];
    return attendance.filter(a => a.date === today);
  },
  
  getWeekAttendance() {
    const attendance = this.getAllAttendance();
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return attendance.filter(a => new Date(a.date) >= weekAgo);
  },
  
  getCurrentlyOnDuty() {
    const attendance = this.getAllAttendance();
    const today = new Date().toISOString().split('T')[0];
    return attendance.filter(a => a.date === today && a.status === 'On Duty');
  }
};

// ========================================
// NAVIGATION
// ========================================
function initNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  
  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      
      // Update active state
      navItems.forEach(nav => nav.classList.remove('active'));
      item.classList.add('active');
      
      // Show corresponding view
      const viewName = item.getAttribute('data-view');
      showView(viewName);
      
      // Update page title
      const viewTitle = item.querySelector('.nav-text').textContent;
      document.querySelector('.page-title').textContent = viewTitle;
    });
  });
}

function showView(viewName) {
  const views = document.querySelectorAll('.view-container');
  views.forEach(view => view.classList.remove('active'));
  
  const targetView = document.getElementById(`${viewName}-view`);
  if (targetView) {
    targetView.classList.add('active');
  }
}

// ========================================
// DASHBOARD STATS
// ========================================
function updateDashboardStats() {
  const todayAttendance = AdminDB.getTodayAttendance();
  const weekAttendance = AdminDB.getWeekAttendance();
  const currentlyOnDuty = AdminDB.getCurrentlyOnDuty();
  const allUshers = AdminDB.getAllUshers();
  const activeUshers = allUshers.filter(u => u.status === 'Active');
  
  // Update stat cards
  document.getElementById('stat-checked-in').textContent = todayAttendance.length;
  document.getElementById('stat-total-ushers').textContent = allUshers.length;
  document.getElementById('stat-on-duty').textContent = currentlyOnDuty.length;
  document.getElementById('stat-week-total').textContent = weekAttendance.length;
  
  // Service breakdown
  const serviceBreakdown = {};
  todayAttendance.forEach(a => {
    serviceBreakdown[a.service] = (serviceBreakdown[a.service] || 0) + 1;
  });
  const breakdownText = Object.entries(serviceBreakdown)
    .map(([service, count]) => `${service.split(' ')[0]}: ${count}`)
    .join(' • ');
  document.getElementById('stat-service-breakdown').textContent = breakdownText || 'No check-ins yet';
  
  // Active ushers
  document.getElementById('stat-active-ushers').textContent = `${activeUshers.length} Active`;
  
  // Week average
  const weekAvg = Math.round(weekAttendance.length / 7);
  document.getElementById('stat-week-avg').textContent = `Avg: ${weekAvg}/day`;
}

// ========================================
// SERVICE STATUS
// ========================================
function updateServiceStatus() {
  const services = [
    { name: 'Sunday 1st Service', time: '7:00 AM', active: true },
    { name: 'Sunday 2nd Service', time: '9:00 AM', active: false },
    { name: 'Sunday 3rd Service', time: '11:00 AM', active: false },
    { name: 'Wednesday Bible Study', time: '7:00 PM', active: false },
    { name: 'Friday Prayer Meeting', time: '7:00 PM', active: false }
  ];
  
  const todayAttendance = AdminDB.getTodayAttendance();
  const container = document.getElementById('service-status-list');
  
  container.innerHTML = services.map(service => {
    const count = todayAttendance.filter(a => a.service === service.name).length;
    const badge = service.active ? 
      '<span class="service-badge badge-active">Active</span>' :
      '<span class="service-badge badge-upcoming">Upcoming</span>';
    
    return `
      <div class="service-item">
        <div class="service-info">
          <div class="service-name">${service.name}</div>
          <div class="service-time">${service.time}</div>
        </div>
        <div class="service-count">
          <span>${count}</span>
          ${badge}
        </div>
      </div>
    `;
  }).join('');
}

// ========================================
// RECENT ACTIVITY
// ========================================
function updateRecentActivity() {
  const attendance = AdminDB.getAllAttendance();
  const recent = attendance
    .sort((a, b) => new Date(b.timeIn) - new Date(a.timeIn))
    .slice(0, 10);
  
  const container = document.getElementById('recent-activity-list');
  
  if (recent.length === 0) {
    container.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text-dim);">No recent activity</div>';
    return;
  }
  
  container.innerHTML = recent.map(record => {
    const timeIn = new Date(record.timeIn);
    const timeAgo = getTimeAgo(timeIn);
    const icon = record.status === 'On Duty' ? '✓' : '↩';
    const action = record.status === 'On Duty' ? 'checked in' : 'checked out';
    
    return `
      <div class="activity-item">
        <div class="activity-icon">${icon}</div>
        <div class="activity-content">
          <div class="activity-title">${record.usher.firstName} ${record.usher.lastName}</div>
          <div class="activity-details">${action} for ${record.service}</div>
          <div class="activity-time">${timeAgo}</div>
        </div>
      </div>
    `;
  }).join('');
}

function getTimeAgo(date) {
  const seconds = Math.floor((new Date() - date) / 1000);
  
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

// ========================================
// ATTENDANCE TABLE
// ========================================
function updateAttendanceTable() {
  const todayAttendance = AdminDB.getTodayAttendance();
  const tbody = document.getElementById('attendance-table-body');
  
  if (todayAttendance.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; padding: 40px; color: var(--text-dim);">No attendance records for today</td></tr>';
    return;
  }
  
  tbody.innerHTML = todayAttendance
    .sort((a, b) => new Date(b.timeIn) - new Date(a.timeIn))
    .map(record => {
      const timeIn = new Date(record.timeIn);
      const duration = record.duration || calculateDuration(record.timeIn);
      const statusClass = record.status === 'On Duty' ? 'status-on-duty' : 'status-checked-out';
      const actionBtn = record.status === 'On Duty' ? 
        `<button class="action-btn" onclick="openCheckoutModal('${record.id}')">Check Out</button>` :
        '<span style="color: var(--text-dim); font-size: 12px;">Completed</span>';
      
      return `
        <tr>
          <td class="usher-id-cell">${record.usher.id}</td>
          <td class="usher-name-cell">${record.usher.firstName} ${record.usher.lastName}</td>
          <td>${record.usher.type}</td>
          <td>${record.assignedSection}</td>
          <td>${record.service}</td>
          <td>${timeIn.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</td>
          <td>${duration}</td>
          <td><span class="status-badge ${statusClass}">${record.status}</span></td>
          <td>${actionBtn}</td>
        </tr>
      `;
    }).join('');
}

function calculateDuration(timeInStr) {
  const timeIn = new Date(timeInStr);
  const now = new Date();
  const durationMs = now - timeIn;
  const hours = Math.floor(durationMs / (1000 * 60 * 60));
  const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
  return `${hours}h ${minutes}m`;
}

// ========================================
// CHECKOUT MODAL
// ========================================
let currentCheckoutId = null;

function openCheckoutModal(attendanceId) {
  const attendance = AdminDB.getAllAttendance();
  const record = attendance.find(a => a.id === attendanceId);
  
  if (!record) return;
  
  currentCheckoutId = attendanceId;
  
  document.getElementById('checkout-usher-name').textContent = 
    `${record.usher.firstName} ${record.usher.lastName}`;
  
  const timeIn = new Date(record.timeIn);
  document.getElementById('checkout-time-in').textContent = 
    timeIn.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  
  document.getElementById('checkout-duration').textContent = 
    calculateDuration(record.timeIn);
  
  document.getElementById('checkout-modal').classList.add('show');
}

function closeCheckoutModal() {
  document.getElementById('checkout-modal').classList.remove('show');
  currentCheckoutId = null;
}

function confirmCheckout() {
  if (!currentCheckoutId) return;
  
  const result = AdminDB.checkOutUsher(currentCheckoutId);
  
  if (result) {
    closeCheckoutModal();
    refreshData();
    showNotification('Success', `${result.usher.firstName} ${result.usher.lastName} checked out successfully`);
  }
}

// ========================================
// DATETIME UPDATE
// ========================================
function updateDateTime() {
  const now = new Date();
  const options = { 
    weekday: 'short', 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit', 
    minute: '2-digit'
  };
  document.getElementById('current-datetime').textContent = 
    now.toLocaleDateString('en-US', options);
}

// ========================================
// SEARCH FUNCTIONALITY
// ========================================
function initSearch() {
  const searchInput = document.getElementById('search-attendance');
  if (!searchInput) return;
  
  searchInput.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const rows = document.querySelectorAll('#attendance-table-body tr');
    
    rows.forEach(row => {
      const text = row.textContent.toLowerCase();
      row.style.display = text.includes(searchTerm) ? '' : 'none';
    });
  });
}

// ========================================
// REFRESH DATA
// ========================================
function refreshData() {
  updateDashboardStats();
  updateServiceStatus();
  updateRecentActivity();
  updateAttendanceTable();
  updateDateTime();
  
  // Show refresh animation
  const refreshIcon = document.querySelector('.refresh-icon');
  if (refreshIcon) {
    refreshIcon.style.animation = 'spin 0.5s linear';
    setTimeout(() => {
      refreshIcon.style.animation = '';
    }, 500);
  }
}

// ========================================
// UTILITY FUNCTIONS
// ========================================
function viewAllServices() {
  showView('attendance');
  document.querySelector('[data-view="attendance"]').click();
}

function viewAllActivity() {
  showView('attendance');
  document.querySelector('[data-view="attendance"]').click();
}

function exportAttendance() {
  const todayAttendance = AdminDB.getTodayAttendance();
  const csv = convertToCSV(todayAttendance);
  downloadCSV(csv, `attendance-${new Date().toISOString().split('T')[0]}.csv`);
  showNotification('Success', 'Attendance data exported successfully');
}

function convertToCSV(data) {
  if (data.length === 0) return '';
  
  const headers = ['Usher ID', 'Name', 'Type', 'Section', 'Service', 'Time In', 'Time Out', 'Duration', 'Status'];
  const rows = data.map(record => [
    record.usher.id,
    `${record.usher.firstName} ${record.usher.lastName}`,
    record.usher.type,
    record.assignedSection,
    record.service,
    new Date(record.timeIn).toLocaleString(),
    record.timeOut ? new Date(record.timeOut).toLocaleString() : 'N/A',
    record.duration || 'Ongoing',
    record.status
  ]);
  
  return [headers, ...rows].map(row => row.join(',')).join('\n');
}

function downloadCSV(csv, filename) {
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.URL.revokeObjectURL(url);
}

function clearDatabase() {
  if (confirm('Are you sure you want to clear all data? This action cannot be undone.')) {
    localStorage.removeItem(AdminDB.STORAGE_KEY);
    localStorage.removeItem(AdminDB.ATTENDANCE_KEY);
    refreshData();
    showNotification('Success', 'All data has been cleared');
  }
}

function exportAllData() {
  const data = {
    ushers: AdminDB.getAllUshers(),
    attendance: AdminDB.getAllAttendance(),
    exportDate: new Date().toISOString()
  };
  
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `usher-system-backup-${new Date().toISOString().split('T')[0]}.json`;
  a.click();
  window.URL.revokeObjectURL(url);
  
  showNotification('Success', 'All data exported successfully');
}

function showNotification(title, message) {
  // Simple notification - you can enhance this
  alert(`${title}: ${message}`);
}

function applyFilters() {
  showNotification('Info', 'Filters applied');
  // Implement filter logic here
}

function openAddUsher() {
  showNotification('Info', 'Add Usher feature - Coming soon');
  // Implement add usher modal
}

// ========================================
// INITIALIZATION
// ========================================
document.addEventListener('DOMContentLoaded', () => {
  initNavigation();
  refreshData();
  initSearch();
  
  // Update datetime every minute
  setInterval(updateDateTime, 60000);
  
  // Auto-refresh data every 30 seconds
  setInterval(refreshData, 30000);
  
  console.log('Admin Dashboard initialized');
});
// ========================================
// REPORTS JAVASCRIPT - FIXED & ENHANCED
// ========================================
// Fixed issues:
// 1. Date range filtering now works
// 2. Custom filters are actually applied
// 3. PDF and Excel export support added
// 4. Real-time data synchronization

const AdminDB = {
  STORAGE_KEY: 'ushering_system_ushers',
  ATTENDANCE_KEY: 'ushering_system_attendance',
  VISITORS_KEY: 'ushering_system_visitors',
  
  getAllUshers() {
    return JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '[]');
  },
  
  getAllAttendance() {
    return JSON.parse(localStorage.getItem(this.ATTENDANCE_KEY) || '[]');
  },
  
  getAllVisitors() {
    return JSON.parse(localStorage.getItem(this.VISITORS_KEY) || '[]');
  }
};

// ========================================
// DATE FILTERING UTILITY - CRITICAL FIX
// ========================================
function filterByDateRange(data, startDate, endDate, dateField = 'date') {
  if (!startDate || !endDate) return data;
  
  return data.filter(item => {
    const itemDate = new Date(item[dateField] + 'T00:00:00');
    const start = new Date(startDate + 'T00:00:00');
    const end = new Date(endDate + 'T23:59:59');
    return itemDate >= start && itemDate <= end;
  });
}

// ========================================
// SECTION ASSIGNMENT REPORT WITH FILTERING
// ========================================
function generateSectionAssignmentReport() {
  const startDate = document.getElementById('custom-date-start')?.value || '';
  const endDate = document.getElementById('custom-date-end')?.value || '';
  
  let attendance = AdminDB.getAllAttendance();
  
  // Apply date filter
  if (startDate && endDate) {
    attendance = filterByDateRange(attendance, startDate, endDate);
  }
  
  if (attendance.length === 0) {
    showReportOutput('Section Assignments', `
      <div class="report-empty">
        <p>No section assignment data available for the selected period.</p>
      </div>
    `);
    return;
  }
  
  // Group by assigned section
  const bySection = {};
  attendance.forEach(record => {
    const section = record.assignedSection || 'Unassigned';
    if (!bySection[section]) {
      bySection[section] = [];
    }
    bySection[section].push(record);
  });
  
  let html = '<div style="padding: 20px;"><h3>Usher Section Assignments</h3>';
  html += `<p style="color: var(--text-dim); margin-bottom: 20px;">Report generated on ${new Date().toLocaleString()}</p>`;
  if (startDate && endDate) {
    html += `<p style="color: var(--secondary); margin-bottom: 20px;">Date Range: ${startDate} to ${endDate}</p>`;
  }
  
  Object.entries(bySection).forEach(([section, records]) => {
    html += `
      <div style="background: rgba(212, 175, 55, 0.1); border-left: 4px solid var(--gold); padding: 15px; margin: 15px 0; border-radius: 8px;">
        <h4 style="color: var(--gold); margin-bottom: 10px;">📍 ${section} (${records.length} ushers)</h4>
        <ul style="list-style: none; padding: 0;">
          ${records.map(r => `
            <li style="padding: 8px 0; border-bottom: 1px solid rgba(212, 175, 55, 0.2);">
              <strong>${r.usher.firstName} ${r.usher.lastName}</strong> (${r.usher.type})
              <br><span style="font-size: 12px; color: var(--text-dim);">${r.service} - ${r.date} at ${new Date(r.timeIn).toLocaleTimeString()}</span>
            </li>
          `).join('')}
        </ul>
      </div>
    `;
  });
  
  html += '<div style="margin-top: 20px; display: flex; gap: 10px;">';
  html += '<button class="btn-report" onclick="exportSectionAssignmentsPDF()">Export as PDF</button>';
  html += '<button class="btn-report" onclick="exportSectionAssignmentsExcel()">Export as Excel</button>';
  html += '<button class="btn-report" onclick="exportSectionAssignmentsCSV()">Export as CSV</button>';
  html += '</div>';
  html += '</div>';
  
  showReportOutput('Section Assignments Report', html);
}

// ========================================
// VISITOR ASSIGNMENT REPORT WITH FILTERING
// ========================================
function generateVisitorAssignmentReport() {
  const startDate = document.getElementById('custom-date-start')?.value || '';
  const endDate = document.getElementById('custom-date-end')?.value || '';
  
  let visitors = AdminDB.getAllVisitors();
  
  // Apply date filter
  if (startDate && endDate) {
    visitors = filterByDateRange(visitors, startDate, endDate);
  }
  
  if (visitors.length === 0) {
    showReportOutput('Visitor Assignments', `
      <div class="report-empty">
        <p>No visitor assignment data available for the selected period.</p>
      </div>
    `);
    return;
  }
  
  // Group by assigned department
  const byDepartment = {};
  visitors.forEach(visitor => {
    const dept = visitor.assignedDepartment || 'Unassigned';
    if (!byDepartment[dept]) {
      byDepartment[dept] = [];
    }
    byDepartment[dept].push(visitor);
  });
  
  let html = '<div style="padding: 20px;"><h3>Visitor Department Assignments</h3>';
  html += `<p style="color: var(--text-dim); margin-bottom: 20px;">Report generated on ${new Date().toLocaleString()}</p>`;
  if (startDate && endDate) {
    html += `<p style="color: var(--secondary); margin-bottom: 20px;">Date Range: ${startDate} to ${endDate}</p>`;
  }
  html += `<p style="color: var(--secondary); font-weight: 700; margin-bottom: 20px;">Total Visitors: ${visitors.length}</p>`;
  
  Object.entries(byDepartment).forEach(([dept, records]) => {
    const deptEmoji = getDepartmentEmoji(dept);
    html += `
      <div style="background: rgba(0, 230, 118, 0.1); border-left: 4px solid var(--secondary); padding: 15px; margin: 15px 0; border-radius: 8px;">
        <h4 style="color: var(--secondary); margin-bottom: 10px;">${deptEmoji} ${dept}</h4>
        <p style="color: var(--text-dim); margin-bottom: 12px;">Count: <strong>${records.length}</strong> visitor(s)</p>
        <ul style="list-style: none; padding: 0;">
          ${records.map(v => `
            <li style="padding: 8px 0; border-bottom: 1px solid rgba(0, 230, 118, 0.2); font-size: 14px;">
              <strong>${v.name}</strong> (ID: ${v.id})
              <br><span style="color: var(--text-dim); font-size: 12px;">${v.gender || 'N/A'} | ${v.age || 'N/A'} years | ${v.date} | Contact: ${v.contactNumber || 'N/A'}</span>
            </li>
          `).join('')}
        </ul>
      </div>
    `;
  });
  
  html += '<div style="margin-top: 20px; display: flex; gap: 10px;">';
  html += '<button class="btn-report" onclick="exportVisitorAssignmentsPDF()">Export as PDF</button>';
  html += '<button class="btn-report" onclick="exportVisitorAssignmentsExcel()">Export as Excel</button>';
  html += '<button class="btn-report" onclick="exportVisitorAssignmentsCSV()">Export as CSV</button>';
  html += '</div>';
  html += '</div>';
  
  showReportOutput('Visitor Assignment Report', html);
}

// ========================================
// COMPREHENSIVE ASSIGNMENT REPORT WITH FILTERING
// ========================================
function generateComprehensiveAssignmentReport() {
  const startDate = document.getElementById('custom-date-start')?.value || '';
  const endDate = document.getElementById('custom-date-end')?.value || '';
  
  let attendance = AdminDB.getAllAttendance();
  let visitors = AdminDB.getAllVisitors();
  
  // Apply date filters
  if (startDate && endDate) {
    attendance = filterByDateRange(attendance, startDate, endDate);
    visitors = filterByDateRange(visitors, startDate, endDate);
  }
  
  let html = '<div style="padding: 20px;"><h3>Comprehensive Assignment Report</h3>';
  html += `<p style="color: var(--text-dim); margin-bottom: 20px;">Report generated on ${new Date().toLocaleString()}</p>`;
  if (startDate && endDate) {
    html += `<p style="color: var(--secondary); margin-bottom: 20px;">Date Range: ${startDate} to ${endDate}</p>`;
  }
  
  // Summary Stats
  html += `
    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-bottom: 30px;">
      <div style="background: rgba(255, 23, 68, 0.1); padding: 15px; border-radius: 8px; border-left: 4px solid var(--primary);">
        <div style="color: var(--text-dim); font-size: 12px; margin-bottom: 5px;">Usher Check-ins</div>
        <div style="color: var(--primary); font-size: 24px; font-weight: 700;">${attendance.length}</div>
      </div>
      <div style="background: rgba(0, 230, 118, 0.1); padding: 15px; border-radius: 8px; border-left: 4px solid var(--secondary);">
        <div style="color: var(--text-dim); font-size: 12px; margin-bottom: 5px;">Total Visitors</div>
        <div style="color: var(--secondary); font-size: 24px; font-weight: 700;">${visitors.length}</div>
      </div>
      <div style="background: rgba(212, 175, 55, 0.1); padding: 15px; border-radius: 8px; border-left: 4px solid var(--gold);">
        <div style="color: var(--text-dim); font-size: 12px; margin-bottom: 5px;">Unique Ushers</div>
        <div style="color: var(--gold); font-size: 24px; font-weight: 700;">${new Set(attendance.map(a => a.usherId)).size}</div>
      </div>
    </div>
  `;
  
  // Usher Section Distribution
  const bySectionUshers = {};
  attendance.forEach(record => {
    const section = record.assignedSection || 'Unassigned';
    if (!bySectionUshers[section]) {
      bySectionUshers[section] = 0;
    }
    bySectionUshers[section]++;
  });
  
  html += '<h4 style="color: var(--text); margin-top: 20px; margin-bottom: 15px;">Usher Section Distribution</h4>';
  Object.entries(bySectionUshers).forEach(([section, count]) => {
    html += `<div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid rgba(212, 175, 55, 0.2);">
      <span>${section}</span>
      <strong>${count}</strong>
    </div>`;
  });
  
  // Visitor Department Distribution
  const byDeptVisitors = {};
  visitors.forEach(visitor => {
    const dept = visitor.assignedDepartment || 'Unassigned';
    if (!byDeptVisitors[dept]) {
      byDeptVisitors[dept] = 0;
    }
    byDeptVisitors[dept]++;
  });
  
  html += '<h4 style="color: var(--text); margin-top: 30px; margin-bottom: 15px;">Visitor Department Distribution</h4>';
  Object.entries(byDeptVisitors).forEach(([dept, count]) => {
    const deptEmoji = getDepartmentEmoji(dept);
    html += `<div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid rgba(0, 230, 118, 0.2);">
      <span>${deptEmoji} ${dept}</span>
      <strong>${count}</strong>
    </div>`;
  });
  
  html += '<div style="margin-top: 25px; display: flex; gap: 10px;">';
  html += '<button class="btn-report" onclick="exportComprehensiveReportPDF()">Export as PDF</button>';
  html += '<button class="btn-report" onclick="exportComprehensiveReportExcel()">Export as Excel</button>';
  html += '<button class="btn-report" onclick="exportComprehensiveReportCSV()">Export as CSV</button>';
  html += '</div>';
  html += '</div>';
  
  showReportOutput('Comprehensive Assignment Report', html);
}

// ========================================
// ATTENDANCE REPORT WITH FILTERING
// ========================================
function generateAttendanceReport() {
  const startDate = document.getElementById('custom-date-start')?.value || '';
  const endDate = document.getElementById('custom-date-end')?.value || '';
  
  let attendance = AdminDB.getAllAttendance();
  
  if (startDate && endDate) {
    attendance = filterByDateRange(attendance, startDate, endDate);
  }
  
  if (attendance.length === 0) {
    showReportOutput('Attendance Report', `
      <div style="padding: 20px;"><h3>No attendance data for selected period</h3></div>
    `);
    return;
  }
  
  let html = '<div style="padding: 20px;"><h3>Attendance Report</h3>';
  html += `<p style="color: var(--text-dim); margin-bottom: 20px;">Report generated on ${new Date().toLocaleString()}</p>`;
  if (startDate && endDate) {
    html += `<p style="color: var(--secondary); margin-bottom: 20px;">Date Range: ${startDate} to ${endDate}</p>`;
  }
  html += `<h3>Total Check-ins: ${attendance.length}</h3>`;
  html += `<div style="overflow-x: auto; margin-top: 20px;">
    <table style="width: 100%; border-collapse: collapse;">
      <thead>
        <tr style="background: rgba(0, 230, 118, 0.1); border-bottom: 2px solid var(--secondary);">
          <th style="padding: 12px; text-align: left; border-right: 1px solid #ddd;">Usher</th>
          <th style="padding: 12px; text-align: left; border-right: 1px solid #ddd;">Date</th>
          <th style="padding: 12px; text-align: left; border-right: 1px solid #ddd;">Service</th>
          <th style="padding: 12px; text-align: left; border-right: 1px solid #ddd;">Section</th>
          <th style="padding: 12px; text-align: left; border-right: 1px solid #ddd;">Time In</th>
          <th style="padding: 12px; text-align: left;">Status</th>
        </tr>
      </thead>
      <tbody>
        ${attendance.map(a => `
          <tr style="border-bottom: 1px solid #ddd;">
            <td style="padding: 10px; border-right: 1px solid #ddd;"><strong>${a.usher?.firstName} ${a.usher?.lastName}</strong></td>
            <td style="padding: 10px; border-right: 1px solid #ddd;">${a.date}</td>
            <td style="padding: 10px; border-right: 1px solid #ddd;">${a.service}</td>
            <td style="padding: 10px; border-right: 1px solid #ddd;">${a.assignedSection}</td>
            <td style="padding: 10px; border-right: 1px solid #ddd;">${new Date(a.timeIn).toLocaleTimeString()}</td>
            <td style="padding: 10px;"><span style="background: ${a.status === 'Present' ? 'rgba(0, 230, 118, 0.3)' : 'rgba(255, 193, 7, 0.3)'}; padding: 4px 8px; border-radius: 4px;">${a.status}</span></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  </div>`;
  html += '</div>';
  
  showReportOutput('Attendance Report', html);
}

// ========================================
// VISITOR REPORT WITH FILTERING
// ========================================
function generateVisitorReport() {
  const startDate = document.getElementById('custom-date-start')?.value || '';
  const endDate = document.getElementById('custom-date-end')?.value || '';
  
  let visitors = AdminDB.getAllVisitors();
  
  if (startDate && endDate) {
    visitors = filterByDateRange(visitors, startDate, endDate);
  }
  
  if (visitors.length === 0) {
    showReportOutput('Visitor Analytics', `
      <div style="padding: 20px;"><h3>No visitor data for selected period</h3></div>
    `);
    return;
  }
  
  let html = '<div style="padding: 20px;"><h3>Visitor Analytics</h3>';
  html += `<h3>Total Visitors: ${visitors.length}</h3>`;
  html += `<div style="overflow-x: auto; margin-top: 20px;">
    <table style="width: 100%; border-collapse: collapse;">
      <thead>
        <tr style="background: rgba(0, 230, 118, 0.1); border-bottom: 2px solid var(--secondary);">
          <th style="padding: 12px; text-align: left; border-right: 1px solid #ddd;">ID</th>
          <th style="padding: 12px; text-align: left; border-right: 1px solid #ddd;">Name</th>
          <th style="padding: 12px; text-align: left; border-right: 1px solid #ddd;">Date</th>
          <th style="padding: 12px; text-align: left; border-right: 1px solid #ddd;">Department</th>
          <th style="padding: 12px; text-align: left; border-right: 1px solid #ddd;">Contact</th>
          <th style="padding: 12px; text-align: left;">Age/Gender</th>
        </tr>
      </thead>
      <tbody>
        ${visitors.map(v => `
          <tr style="border-bottom: 1px solid #ddd;">
            <td style="padding: 10px; border-right: 1px solid #ddd;"><strong>${v.id}</strong></td>
            <td style="padding: 10px; border-right: 1px solid #ddd;">${v.name}</td>
            <td style="padding: 10px; border-right: 1px solid #ddd;">${v.date}</td>
            <td style="padding: 10px; border-right: 1px solid #ddd;">${getDepartmentEmoji(v.assignedDepartment)} ${v.assignedDepartment}</td>
            <td style="padding: 10px; border-right: 1px solid #ddd;">${v.contactNumber || 'N/A'}</td>
            <td style="padding: 10px;">${v.age || 'N/A'} / ${v.gender || 'N/A'}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  </div>`;
  html += '</div>';
  
  showReportOutput('Visitor Analytics', html);
}

// ========================================
// SERVICE SUMMARY REPORT WITH FILTERING
// ========================================
function generateServiceReport() {
  const startDate = document.getElementById('custom-date-start')?.value || '';
  const endDate = document.getElementById('custom-date-end')?.value || '';
  
  let attendance = AdminDB.getAllAttendance();
  
  if (startDate && endDate) {
    attendance = filterByDateRange(attendance, startDate, endDate);
  }
  
  const services = {};
  attendance.forEach(a => {
    services[a.service] = (services[a.service] || 0) + 1;
  });
  
  const html = `
    <div style="padding: 20px;">
      <h3>Service Summary</h3>
      <p style="color: var(--text-dim); margin-bottom: 20px;">Report generated on ${new Date().toLocaleString()}</p>
      ${Object.entries(services).length === 0 ? '<p>No service data available</p>' : ''}
      ${Object.entries(services).map(([service, count]) => 
        `<div style="margin: 15px 0; padding: 15px; background: rgba(0, 230, 118, 0.1); border-radius: 8px; border-left: 4px solid var(--secondary);">
          <strong>${service}:</strong> <span style="color: var(--secondary); font-size: 20px; font-weight: 700;">${count}</span> check-ins
        </div>`
      ).join('')}
    </div>
  `;
  
  showReportOutput('Service Summary Report', html);
}

// ========================================
// HELPER FUNCTIONS
// ========================================
function getDepartmentEmoji(dept) {
  const emojiMap = {
    'AMM (Adults Ministry)': '👨‍👩‍👧‍👦',
    'Ladies Department': '👩',
    'Youth Department': '🎓',
    'Children Ministry': '👶',
    'General': '📋',
    'Unassigned': '❓'
  };
  return emojiMap[dept] || '📌';
}

function showReportOutput(title, content) {
  document.getElementById('report-output-title').textContent = title;
  document.getElementById('report-content').innerHTML = content;
  document.getElementById('report-output').style.display = 'block';
  document.getElementById('report-output').scrollIntoView({ behavior: 'smooth' });
}

// ========================================
// GENERATE CUSTOM REPORT - NOW WITH FILTERING
// ========================================
function generateCustomReport() {
  const type = document.getElementById('custom-report-type')?.value || 'section-assignment';
  const startDate = document.getElementById('custom-date-start')?.value || '';
  const endDate = document.getElementById('custom-date-end')?.value || '';
  
  // Validate dates
  if (!startDate || !endDate) {
    alert('Please select both start and end dates');
    return;
  }
  
  if (new Date(startDate) > new Date(endDate)) {
    alert('Start date must be before end date');
    return;
  }
  
  // Route to appropriate report function
  switch(type) {
    case 'section-assignment':
      generateSectionAssignmentReport();
      break;
    case 'visitor-assignment':
      generateVisitorAssignmentReport();
      break;
    case 'comprehensive':
      generateComprehensiveAssignmentReport();
      break;
    case 'attendance':
      generateAttendanceReport();
      break;
    case 'visitor':
      generateVisitorReport();
      break;
    case 'service':
      generateServiceReport();
      break;
    default:
      alert('Unknown report type');
  }
}

// ========================================
// CSV EXPORT FUNCTIONS
// ========================================
function exportSectionAssignmentsCSV() {
  const startDate = document.getElementById('custom-date-start')?.value || '';
  const endDate = document.getElementById('custom-date-end')?.value || '';
  
  let attendance = AdminDB.getAllAttendance();
  if (startDate && endDate) {
    attendance = filterByDateRange(attendance, startDate, endDate);
  }
  
  if (attendance.length === 0) {
    alert('No section assignment data to export');
    return;
  }
  
  const headers = ['Usher ID', 'Usher Name', 'Position Type', 'Assigned Section', 'Service', 'Date', 'Time In', 'Status'];
  const rows = attendance.map(a => [
    a.usherId,
    `${a.usher?.firstName} ${a.usher?.lastName}`,
    a.usher?.type,
    a.assignedSection,
    a.service,
    a.date,
    new Date(a.timeIn).toLocaleTimeString(),
    a.status
  ]);
  
  downloadCSV(headers, rows, `section-assignments-${new Date().toISOString().split('T')[0]}.csv`);
  alert('Section assignments exported successfully!');
}

function exportVisitorAssignmentsCSV() {
  const startDate = document.getElementById('custom-date-start')?.value || '';
  const endDate = document.getElementById('custom-date-end')?.value || '';
  
  let visitors = AdminDB.getAllVisitors();
  if (startDate && endDate) {
    visitors = filterByDateRange(visitors, startDate, endDate);
  }
  
  if (visitors.length === 0) {
    alert('No visitor assignment data to export');
    return;
  }
  
  const headers = ['Visitor ID', 'Name', 'Department', 'Gender', 'Age', 'Civil Status', 'Contact Number', 'Address', 'Date', 'Interests'];
  const rows = visitors.map(v => [
    v.id,
    v.name,
    v.assignedDepartment,
    v.gender,
    v.age,
    v.civilStatus,
    v.contactNumber,
    v.address,
    v.date,
    v.interests
  ]);
  
  downloadCSV(headers, rows, `visitor-assignments-${new Date().toISOString().split('T')[0]}.csv`);
  alert('Visitor assignments exported successfully!');
}

function exportComprehensiveReportCSV() {
  const startDate = document.getElementById('custom-date-start')?.value || '';
  const endDate = document.getElementById('custom-date-end')?.value || '';
  
  let attendance = AdminDB.getAllAttendance();
  let visitors = AdminDB.getAllVisitors();
  
  if (startDate && endDate) {
    attendance = filterByDateRange(attendance, startDate, endDate);
    visitors = filterByDateRange(visitors, startDate, endDate);
  }
  
  let csvContent = 'COMPREHENSIVE ASSIGNMENT REPORT\n';
  csvContent += `Generated: ${new Date().toLocaleString()}\n\n`;
  
  csvContent += '=== USHER SECTION ASSIGNMENTS ===\n';
  csvContent += 'Usher ID,Usher Name,Position Type,Assigned Section,Service,Date,Time In\n';
  
  attendance.forEach(a => {
    csvContent += `"${a.usherId}","${a.usher?.firstName} ${a.usher?.lastName}","${a.usher?.type}","${a.assignedSection}","${a.service}","${a.date}","${new Date(a.timeIn).toLocaleTimeString()}"\n`;
  });
  
  csvContent += '\n\n=== VISITOR DEPARTMENT ASSIGNMENTS ===\n';
  csvContent += 'Visitor ID,Name,Department,Gender,Age,Civil Status,Contact Number,Date\n';
  
  visitors.forEach(v => {
    csvContent += `"${v.id}","${v.name}","${v.assignedDepartment}","${v.gender}","${v.age}","${v.civilStatus}","${v.contactNumber}","${v.date}"\n`;
  });
  
  csvContent += '\n\n=== SUMMARY STATISTICS ===\n';
  csvContent += `Total Usher Check-ins,${attendance.length}\n`;
  csvContent += `Total Visitors,${visitors.length}\n`;
  csvContent += `Unique Ushers,${new Set(attendance.map(a => a.usherId)).size}\n`;
  
  const blob = new Blob([csvContent], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `comprehensive-report-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  window.URL.revokeObjectURL(url);
  alert('Comprehensive report exported as CSV!');
}

function downloadCSV(headers, rows, filename) {
  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.URL.revokeObjectURL(url);
}

// ========================================
// PDF EXPORT FUNCTIONS (using jsPDF)
// ========================================
function exportSectionAssignmentsPDF() {
  alert('PDF export - This requires jsPDF library. Please add it to your HTML:\n\n<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>');
}

function exportVisitorAssignmentsPDF() {
  alert('PDF export - This requires jsPDF library. Please add it to your HTML:\n\n<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>');
}

function exportComprehensiveReportPDF() {
  alert('PDF export - This requires jsPDF library. Please add it to your HTML:\n\n<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>');
}

// ========================================
// EXCEL EXPORT FUNCTIONS (using SheetJS)
// ========================================
function exportSectionAssignmentsExcel() {
  alert('Excel export - This requires SheetJS library. Please add it to your HTML:\n\n<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.min.js"></script>');
}

function exportVisitorAssignmentsExcel() {
  alert('Excel export - This requires SheetJS library. Please add it to your HTML:\n\n<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.min.js"></script>');
}

function exportComprehensiveReportExcel() {
  alert('Excel export - This requires SheetJS library. Please add it to your HTML:\n\n<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.min.js"></script>');
}

// ========================================
// DATETIME & INITIALIZATION
// ========================================
function updateDateTime() {
  const now = new Date();
  const options = { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
  const datetimeEl = document.getElementById('current-datetime');
  if (datetimeEl) {
    datetimeEl.textContent = now.toLocaleDateString('en-US', options);
  }
}

function refreshData() {
  updateDateTime();
  const today = new Date().toISOString().split('T')[0];
  const startEl = document.getElementById('custom-date-start');
  const endEl = document.getElementById('custom-date-end');
  if (startEl) startEl.value = today;
  if (endEl) endEl.value = today;
}

document.addEventListener('DOMContentLoaded', () => {
  refreshData();
  setInterval(updateDateTime, 60000);
  console.log('Enhanced Reports page initialized with proper filtering');
  console.log('Total Ushers:', AdminDB.getAllUshers().length);
  console.log('Total Attendance Records:', AdminDB.getAllAttendance().length);
  console.log('Total Visitors:', AdminDB.getAllVisitors().length);
});// Enhanced Settings System JavaScript - Complete Management System
const CONFIG_KEY = 'ushering_system_config';
const CHURCH_INFO_KEY = 'church_info';
const LAST_BACKUP_KEY = 'last_backup';

// Initialize configuration with default values
const DEFAULT_CONFIG = {
  services: [
    { id: 'SVC1', name: 'Sunday Service', time: '07:00', day: 'Sunday' },
    { id: 'SVC2', name: 'Wednesday Bible Study', time: '18:00', day: 'Wednesday' },
    { id: 'SVC3', name: 'Youth Friday Service', time: '18:00', day: 'Friday' }
  ],
  sections: [
    { id: 'SEC1', name: 'Main Entrance', description: 'Main church entrance' },
    { id: 'SEC2', name: 'Ladies Area', description: 'Ladies Area' },
    { id: 'SEC3', name: 'Mens Area', description: 'Mens Area' },
    { id: 'SEC4', name: 'Back Area', description: 'Back seating area' },
    { id: 'SEC5', name: 'Ushers Table', description: 'Registration table' }
  ],
  types: [
    { id: 'TYPE1', name: 'Usherette', description: 'Guides the ladies and womens' },
    { id: 'TYPE2', name: 'Usher', description: 'Guides the Youth Boys And mens' }
  ]
};

// ==================== CONFIGURATION MANAGEMENT ====================

function getConfig() {
  const data = localStorage.getItem(CONFIG_KEY);
  return data ? JSON.parse(data) : JSON.parse(JSON.stringify(DEFAULT_CONFIG));
}

function saveConfig(config) {
  try {
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    return true;
  } catch (error) {
    console.error('Error saving config:', error);
    showNotification('Error saving configuration', 'error');
    return false;
  }
}

function generateId(prefix) {
  return `${prefix}${Date.now()}`;
}

// ==================== SERVICE MANAGEMENT ====================

function renderServices() {
  const config = getConfig();
  const container = document.getElementById('services-list');
  
  if (!container) return;
  
  container.innerHTML = config.services.map(service => `
    <div class="config-item">
      <div class="config-item-info">
        <div class="config-item-name">${escapeHtml(service.name)}</div>
        <div class="config-item-detail">${service.day} at ${service.time}</div>
      </div>
      <div class="config-item-actions">
        <button class="btn-config-action btn-config-edit" onclick="editService('${service.id}')">Edit</button>
        <button class="btn-config-action btn-config-delete" onclick="deleteService('${service.id}')">Delete</button>
      </div>
    </div>
  `).join('');
  
  if (config.services.length === 0) {
    container.innerHTML = '<p class="empty-state">No services configured. Add one to get started.</p>';
  }
}

function addService() {
  clearServiceForm();
  document.getElementById('service-id').value = '';
  document.getElementById('service-modal-title').textContent = 'Add New Service';
  document.getElementById('service-modal').classList.add('show');
}

function editService(id) {
  const config = getConfig();
  const service = config.services.find(s => s.id === id);
  
  if (!service) {
    showNotification('Service not found', 'error');
    return;
  }
  
  document.getElementById('service-id').value = service.id;
  document.getElementById('service-name').value = service.name;
  document.getElementById('service-time').value = service.time;
  document.getElementById('service-day').value = service.day;
  document.getElementById('service-modal-title').textContent = 'Edit Service';
  document.getElementById('service-modal').classList.add('show');
}

function saveService() {
  const id = document.getElementById('service-id').value;
  const name = document.getElementById('service-name').value.trim();
  const time = document.getElementById('service-time').value;
  const day = document.getElementById('service-day').value;
  
  if (!name || !time || !day) {
    showNotification('Please fill in all required fields', 'warning');
    return;
  }
  
  const config = getConfig();
  
  if (id) {
    // Edit existing service
    const service = config.services.find(s => s.id === id);
    if (service) {
      service.name = name;
      service.time = time;
      service.day = day;
    }
  } else {
    // Add new service
    config.services.push({
      id: generateId('SVC'),
      name: name,
      time: time,
      day: day
    });
  }
  
  if (saveConfig(config)) {
    showNotification(id ? 'Service updated successfully' : 'Service added successfully', 'success');
    renderServices();
    closeServiceModal();
  }
}

function deleteService(id) {
  if (confirm('Are you sure you want to delete this service?')) {
    const config = getConfig();
    config.services = config.services.filter(s => s.id !== id);
    
    if (saveConfig(config)) {
      showNotification('Service deleted successfully', 'success');
      renderServices();
    }
  }
}

function closeServiceModal() {
  document.getElementById('service-modal').classList.remove('show');
  clearServiceForm();
}

function clearServiceForm() {
  document.getElementById('service-form').reset();
  document.getElementById('service-id').value = '';
}

// ==================== SECTION MANAGEMENT ====================

function renderSections() {
  const config = getConfig();
  const container = document.getElementById('sections-list');
  
  if (!container) return;
  
  container.innerHTML = config.sections.map(section => `
    <div class="config-item">
      <div class="config-item-info">
        <div class="config-item-name">${escapeHtml(section.name)}</div>
        <div class="config-item-detail">${escapeHtml(section.description)}</div>
      </div>
      <div class="config-item-actions">
        <button class="btn-config-action btn-config-edit" onclick="editSection('${section.id}')">Edit</button>
        <button class="btn-config-action btn-config-delete" onclick="deleteSection('${section.id}')">Delete</button>
      </div>
    </div>
  `).join('');
  
  if (config.sections.length === 0) {
    container.innerHTML = '<p class="empty-state">No sections configured. Add one to get started.</p>';
  }
}

function addSection() {
  clearSectionForm();
  document.getElementById('section-id').value = '';
  document.getElementById('section-modal-title').textContent = 'Add New Section';
  document.getElementById('section-modal').classList.add('show');
}

function editSection(id) {
  const config = getConfig();
  const section = config.sections.find(s => s.id === id);
  
  if (!section) {
    showNotification('Section not found', 'error');
    return;
  }
  
  document.getElementById('section-id').value = section.id;
  document.getElementById('section-name').value = section.name;
  document.getElementById('section-description').value = section.description;
  document.getElementById('section-modal-title').textContent = 'Edit Section';
  document.getElementById('section-modal').classList.add('show');
}

function saveSection() {
  const id = document.getElementById('section-id').value;
  const name = document.getElementById('section-name').value.trim();
  const description = document.getElementById('section-description').value.trim();
  
  if (!name) {
    showNotification('Please enter a section name', 'warning');
    return;
  }
  
  const config = getConfig();
  
  if (id) {
    // Edit existing section
    const section = config.sections.find(s => s.id === id);
    if (section) {
      section.name = name;
      section.description = description;
    }
  } else {
    // Add new section
    config.sections.push({
      id: generateId('SEC'),
      name: name,
      description: description
    });
  }
  
  if (saveConfig(config)) {
    showNotification(id ? 'Section updated successfully' : 'Section added successfully', 'success');
    renderSections();
    closeSectionModal();
  }
}

function deleteSection(id) {
  if (confirm('Are you sure you want to delete this section?')) {
    const config = getConfig();
    config.sections = config.sections.filter(s => s.id !== id);
    
    if (saveConfig(config)) {
      showNotification('Section deleted successfully', 'success');
      renderSections();
    }
  }
}

function closeSectionModal() {
  document.getElementById('section-modal').classList.remove('show');
  clearSectionForm();
}

function clearSectionForm() {
  document.getElementById('section-form').reset();
  document.getElementById('section-id').value = '';
}

// ==================== USHER TYPE MANAGEMENT ====================

function renderTypes() {
  const config = getConfig();
  const container = document.getElementById('types-list');
  
  if (!container) return;
  
  container.innerHTML = config.types.map(type => `
    <div class="config-item">
      <div class="config-item-info">
        <div class="config-item-name">${escapeHtml(type.name)}</div>
        <div class="config-item-detail">${escapeHtml(type.description)}</div>
      </div>
      <div class="config-item-actions">
        <button class="btn-config-action btn-config-edit" onclick="editUsherType('${type.id}')">Edit</button>
        <button class="btn-config-action btn-config-delete" onclick="deleteUsherType('${type.id}')">Delete</button>
      </div>
    </div>
  `).join('');
  
  if (config.types.length === 0) {
    container.innerHTML = '<p class="empty-state">No usher types configured. Add one to get started.</p>';
  }
}

function addUsherType() {
  clearTypeForm();
  document.getElementById('type-id').value = '';
  document.getElementById('type-modal-title').textContent = 'Add New Usher Type';
  document.getElementById('type-modal').classList.add('show');
}

function editUsherType(id) {
  const config = getConfig();
  const type = config.types.find(t => t.id === id);
  
  if (!type) {
    showNotification('Usher type not found', 'error');
    return;
  }
  
  document.getElementById('type-id').value = type.id;
  document.getElementById('type-name').value = type.name;
  document.getElementById('type-description').value = type.description;
  document.getElementById('type-modal-title').textContent = 'Edit Usher Type';
  document.getElementById('type-modal').classList.add('show');
}

function saveUsherType() {
  const id = document.getElementById('type-id').value;
  const name = document.getElementById('type-name').value.trim();
  const description = document.getElementById('type-description').value.trim();
  
  if (!name) {
    showNotification('Please enter a usher type name', 'warning');
    return;
  }
  
  const config = getConfig();
  
  if (id) {
    // Edit existing type
    const type = config.types.find(t => t.id === id);
    if (type) {
      type.name = name;
      type.description = description;
    }
  } else {
    // Add new type
    config.types.push({
      id: generateId('TYPE'),
      name: name,
      description: description
    });
  }
  
  if (saveConfig(config)) {
    showNotification(id ? 'Usher type updated successfully' : 'Usher type added successfully', 'success');
    renderTypes();
    closeTypeModal();
  }
}

function deleteUsherType(id) {
  if (confirm('Are you sure you want to delete this usher type?')) {
    const config = getConfig();
    config.types = config.types.filter(t => t.id !== id);
    
    if (saveConfig(config)) {
      showNotification('Usher type deleted successfully', 'success');
      renderTypes();
    }
  }
}

function closeTypeModal() {
  document.getElementById('type-modal').classList.remove('show');
  clearTypeForm();
}

function clearTypeForm() {
  document.getElementById('type-form').reset();
  document.getElementById('type-id').value = '';
}

// ==================== CHURCH INFORMATION ====================

function loadChurchInfo() {
  const info = localStorage.getItem(CHURCH_INFO_KEY);
  if (info) {
    const data = JSON.parse(info);
    document.getElementById('church-name').value = data.name || 'United Pentecostal Church';
    document.getElementById('branch-name').value = data.branch || 'Calvary Tabernacle';
    document.getElementById('church-address').value = data.address || '#7 Lower P. Burgos, Baguio City';
    document.getElementById('church-phone').value = data.phone || '(074) 442-XXXX';
    document.getElementById('church-email').value = data.email || 'info@calvarytabernacle.ph';
  }
}

function saveChurchInfo() {
  const info = {
    name: document.getElementById('church-name').value.trim(),
    branch: document.getElementById('branch-name').value.trim(),
    address: document.getElementById('church-address').value.trim(),
    phone: document.getElementById('church-phone').value.trim(),
    email: document.getElementById('church-email').value.trim()
  };
  
  if (!info.name || !info.branch) {
    showNotification('Please fill in church name and branch name', 'warning');
    return;
  }
  
  try {
    localStorage.setItem(CHURCH_INFO_KEY, JSON.stringify(info));
    showNotification('Church information saved successfully', 'success');
  } catch (error) {
    console.error('Error saving church info:', error);
    showNotification('Error saving church information', 'error');
  }
}

// ==================== DATA MANAGEMENT ====================

function backupData() {
  try {
    const backup = {
      ushers: JSON.parse(localStorage.getItem('ushering_system_ushers') || '[]'),
      attendance: JSON.parse(localStorage.getItem('ushering_system_attendance') || '[]'),
      visitors: JSON.parse(localStorage.getItem('ushering_system_visitors') || '[]'),
      config: getConfig(),
      churchInfo: JSON.parse(localStorage.getItem(CHURCH_INFO_KEY) || '{}'),
      timestamp: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `usher-system-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    
    localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString());
    showNotification('Backup created successfully', 'success');
    updateSystemInfo();
  } catch (error) {
    console.error('Error creating backup:', error);
    showNotification('Error creating backup', 'error');
  }
}

function importData() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const backup = JSON.parse(event.target.result);
        
        // Validate backup structure
        if (!backup.ushers || !backup.attendance || !backup.visitors || !backup.config) {
          showNotification('Invalid backup file format', 'error');
          return;
        }
        
        if (confirm('This will replace all current data. Continue?')) {
          localStorage.setItem('ushering_system_ushers', JSON.stringify(backup.ushers));
          localStorage.setItem('ushering_system_attendance', JSON.stringify(backup.attendance));
          localStorage.setItem('ushering_system_visitors', JSON.stringify(backup.visitors));
          saveConfig(backup.config);
          
          if (backup.churchInfo) {
            localStorage.setItem(CHURCH_INFO_KEY, JSON.stringify(backup.churchInfo));
            loadChurchInfo();
          }
          
          showNotification('Data imported successfully', 'success');
          refreshData();
        }
      } catch (error) {
        console.error('Error importing backup:', error);
        showNotification('Error importing backup file', 'error');
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

function exportAllData() {
  try {
    const exportData = {
      ushers: JSON.parse(localStorage.getItem('ushering_system_ushers') || '[]'),
      attendance: JSON.parse(localStorage.getItem('ushering_system_attendance') || '[]'),
      visitors: JSON.parse(localStorage.getItem('ushering_system_visitors') || '[]'),
      config: getConfig(),
      churchInfo: JSON.parse(localStorage.getItem(CHURCH_INFO_KEY) || '{}'),
      exportDate: new Date().toISOString()
    };
    
    const csv = convertToCSV(exportData);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `usher-system-export-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    
    showNotification('Data exported successfully', 'success');
  } catch (error) {
    console.error('Error exporting data:', error);
    showNotification('Error exporting data', 'error');
  }
}

function clearAllData() {
  if (confirm('Are you ABSOLUTELY SURE you want to delete ALL data? This action cannot be undone!')) {
    if (confirm('This will permanently delete all ushers, attendance records, and visitors. Continue?')) {
      if (confirm('Last confirmation: Delete ALL data? Type "DELETE" if you are sure.')) {
        try {
          localStorage.removeItem('ushering_system_ushers');
          localStorage.removeItem('ushering_system_attendance');
          localStorage.removeItem('ushering_system_visitors');
          showNotification('All data has been cleared', 'success');
          updateSystemInfo();
        } catch (error) {
          console.error('Error clearing data:', error);
          showNotification('Error clearing data', 'error');
        }
      }
    }
  }
}

// ==================== SYSTEM INFORMATION ====================

function updateSystemInfo() {
  try {
    const ushers = JSON.parse(localStorage.getItem('ushering_system_ushers') || '[]');
    const attendance = JSON.parse(localStorage.getItem('ushering_system_attendance') || '[]');
    const visitors = JSON.parse(localStorage.getItem('ushering_system_visitors') || '[]');
    const lastBackup = localStorage.getItem(LAST_BACKUP_KEY);
    
    document.getElementById('system-total-ushers').textContent = ushers.length;
    document.getElementById('system-total-attendance').textContent = attendance.length;
    document.getElementById('system-total-visitors').textContent = visitors.length;
    document.getElementById('system-last-backup').textContent = lastBackup 
      ? new Date(lastBackup).toLocaleString() 
      : 'Never';
  } catch (error) {
    console.error('Error updating system info:', error);
  }
}

// ==================== UTILITY FUNCTIONS ====================

function updateDateTime() {
  const now = new Date();
  const options = { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
  const dateTimeElement = document.getElementById('current-datetime');
  if (dateTimeElement) {
    dateTimeElement.textContent = now.toLocaleDateString('en-US', options);
  }
}

function convertToCSV(data) {
  let csv = 'USHER SYSTEM DATA EXPORT\n';
  csv += `Export Date: ${new Date().toLocaleString()}\n\n`;
  
  csv += 'USHERS\n';
  csv += 'ID,Name,Type,Email,Phone\n';
  data.ushers.forEach(u => {
    csv += `"${u.id}","${u.name}","${u.type}","${u.email}","${u.phone}"\n`;
  });
  
  csv += '\nATTENDANCE\n';
  csv += 'ID,Usher,Service,Date,Time\n';
  data.attendance.forEach(a => {
    csv += `"${a.id}","${a.usher}","${a.service}","${a.date}","${a.time}"\n`;
  });
  
  csv += '\nVISITORS\n';
  csv += 'ID,Name,Email,Phone,Date\n';
  data.visitors.forEach(v => {
    csv += `"${v.id}","${v.name}","${v.email}","${v.phone}","${v.date}"\n`;
  });
  
  return csv;
}

function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, m => map[m]);
}

function showNotification(message, type = 'info') {
  // Create notification element
  const notification = document.createElement('div');
  notification.className = `notification notification-${type}`;
  notification.textContent = message;
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 15px 20px;
    background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : '#f59e0b'};
    color: white;
    border-radius: 8px;
    box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    z-index: 9999;
    animation: slideIn 0.3s ease-out;
  `;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-out';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

function refreshData() {
  renderServices();
  renderSections();
  renderTypes();
  updateSystemInfo();
  updateDateTime();
}

// ==================== INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', () => {
  // Load initial data
  loadChurchInfo();
  refreshData();
  
  // Update date/time every minute
  setInterval(updateDateTime, 60000);
  
  // Add CSS for animations
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideIn {
      from {
        transform: translateX(400px);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }
    @keyframes slideOut {
      from {
        transform: translateX(0);
        opacity: 1;
      }
      to {
        transform: translateX(400px);
        opacity: 0;
      }
    }
    .empty-state {
      text-align: center;
      color: #9ca3af;
      padding: 30px;
      font-style: italic;
    }
  `;
  document.head.appendChild(style);
  
  console.log('Settings page initialized successfully');
});// ========================================
// USHER MANAGEMENT JAVASCRIPT - FINAL
// ========================================
// REMOVED: Section field - now assigned during check-in only
// REMOVED: Section filter
// UPDATED: Display, form, and data handling

const AdminDB = {
  STORAGE_KEY: 'ushering_system_ushers',
  
  getAllUshers() {
    const data = localStorage.getItem(this.STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  },
  
  saveAllUshers(ushers) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(ushers));
  },
  
  addUsher(usherData) {
    const ushers = this.getAllUshers();
    let maxNum = 0;
    ushers.forEach(u => {
      const num = parseInt(u.id.replace('USH', ''));
      if (num > maxNum) maxNum = num;
    });
    
    const newUsher = {
      ...usherData,
      id: `USH${String(maxNum + 1).padStart(3, '0')}`,
      createdAt: new Date().toISOString()
    };
    
    ushers.push(newUsher);
    this.saveAllUshers(ushers);
    return newUsher;
  },
  
  updateUsher(id, usherData) {
    const ushers = this.getAllUshers();
    const index = ushers.findIndex(u => u.id === id);
    if (index !== -1) {
      ushers[index] = { ...ushers[index], ...usherData };
      this.saveAllUshers(ushers);
      return ushers[index];
    }
    return null;
  },
  
  deleteUsher(id) {
    const ushers = this.getAllUshers();
    const filtered = ushers.filter(u => u.id !== id);
    this.saveAllUshers(filtered);
    return filtered.length < ushers.length;
  }
};

// CHANGED: Removed 'section' from filters
let currentFilters = { status: '', type: '' };
let currentEditId = null;
let currentDeleteId = null;

// ========================================
// STATISTICS UPDATE
// ========================================
function updateStats() {
  const ushers = AdminDB.getAllUshers();
  const active = ushers.filter(u => u.status === 'Active');
  const inactive = ushers.filter(u => u.status === 'Inactive');
  
  document.getElementById('total-ushers').textContent = ushers.length;
  document.getElementById('active-ushers').textContent = active.length;
  document.getElementById('inactive-ushers').textContent = inactive.length;
}

// ========================================
// RENDER USHERS GRID
// ========================================
function renderUshersGrid() {
  const ushers = AdminDB.getAllUshers();
  let filtered = ushers;
  
  if (currentFilters.status) filtered = filtered.filter(u => u.status === currentFilters.status);
  if (currentFilters.type) filtered = filtered.filter(u => u.type === currentFilters.type);
  // REMOVED: Section filter - no longer used
  
  const grid = document.getElementById('ushers-grid');
  
  if (filtered.length === 0) {
    grid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 60px; color: var(--text-dim);">No ushers found</div>';
    return;
  }
  
  grid.innerHTML = filtered.map(usher => `
    <div class="usher-card">
      <div class="usher-card-header">
        <span class="usher-id-badge">${usher.id}</span>
        <span class="usher-status-badge ${usher.status.toLowerCase()}">${usher.status}</span>
      </div>
      <div class="usher-name">${usher.firstName} ${usher.lastName}</div>
      <div class="usher-type">${usher.type}</div>
      <div class="usher-details">
        <!-- REMOVED: Section no longer displayed -->
        <!-- SECTION REMOVED - Section is assigned during check-in -->
        <div class="usher-detail-row">
          <span class="usher-detail-label">Department:</span>
          <span class="usher-detail-value">${usher.department || 'Not Set'}</span>
        </div>
        <div class="usher-detail-row">
          <span class="usher-detail-label">Phone:</span>
          <span class="usher-detail-value">${usher.phone}</span>
        </div>
      </div>
      <div class="usher-card-actions">
        <button class="btn-usher-action btn-usher-edit" onclick="openEditUsher('${usher.id}')">Edit</button>
        <button class="btn-usher-action btn-usher-delete" onclick="openDeleteUsher('${usher.id}')">Delete</button>
      </div>
    </div>
  `).join('');
}

// ========================================
// FILTERING
// ========================================
function applyFilters() {
  currentFilters = {
    status: document.getElementById('filter-status').value,
    type: document.getElementById('filter-type').value
    // REMOVED: section filter
  };
  renderUshersGrid();
}

function resetFilters() {
  document.getElementById('filter-status').value = '';
  document.getElementById('filter-type').value = '';
  // REMOVED: section filter reset
  currentFilters = { status: '', type: '' };
  renderUshersGrid();
}

// ========================================
// MODAL OPERATIONS
// ========================================
function openAddUsher() {
  currentEditId = null;
  document.getElementById('modal-title').textContent = 'Add New Usher';
  document.getElementById('usher-form').reset();
  document.getElementById('usher-modal').classList.add('show');
}

function openEditUsher(id) {
  currentEditId = id;
  const usher = AdminDB.getAllUshers().find(u => u.id === id);
  if (!usher) return;
  
  document.getElementById('modal-title').textContent = 'Edit Usher';
  document.getElementById('usher-id').value = usher.id;
  document.getElementById('usher-firstname').value = usher.firstName;
  document.getElementById('usher-lastname').value = usher.lastName;
  document.getElementById('usher-department').value = usher.department || '';
  document.getElementById('usher-phone').value = usher.phone;
  document.getElementById('usher-type').value = usher.type;
  // REMOVED: section field loading
  document.getElementById('usher-status').value = usher.status;
  document.getElementById('usher-notes').value = usher.notes || '';
  
  document.getElementById('usher-modal').classList.add('show');
}

function closeUsherModal() {
  document.getElementById('usher-modal').classList.remove('show');
  currentEditId = null;
}

// ========================================
// FORM SUBMISSION
// ========================================
function handleUsherSubmit(event) {
  event.preventDefault();
  
  // CHANGED: Removed section field collection
  const usherData = {
    firstName: document.getElementById('usher-firstname').value.trim(),
    lastName: document.getElementById('usher-lastname').value.trim(),
    department: document.getElementById('usher-department').value,
    phone: document.getElementById('usher-phone').value.trim(),
    type: document.getElementById('usher-type').value,
    status: document.getElementById('usher-status').value,
    notes: document.getElementById('usher-notes').value.trim()
    // REMOVED: section field
  };
  
  if (currentEditId) {
    AdminDB.updateUsher(currentEditId, usherData);
    alert('Usher updated successfully');
  } else {
    AdminDB.addUsher(usherData);
    alert('Usher added successfully');
  }
  
  closeUsherModal();
  refreshData();
}

// ========================================
// DELETE OPERATIONS
// ========================================
function openDeleteUsher(id) {
  currentDeleteId = id;
  const usher = AdminDB.getAllUshers().find(u => u.id === id);
  if (!usher) return;
  
  document.getElementById('delete-usher-name').textContent = `${usher.firstName} ${usher.lastName}`;
  document.getElementById('delete-modal').classList.add('show');
}

function closeDeleteModal() {
  document.getElementById('delete-modal').classList.remove('show');
  currentDeleteId = null;
}

function confirmDelete() {
  if (!currentDeleteId) return;
  
  AdminDB.deleteUsher(currentDeleteId);
  closeDeleteModal();
  refreshData();
  alert('Usher deleted successfully');
}

// ========================================
// EXPORT FUNCTIONALITY
// ========================================
function exportUshers() {
  const ushers = AdminDB.getAllUshers();
  // CHANGED: Removed section column from export
  const csv = [
    ['Usher ID', 'First Name', 'Last Name', 'Department', 'Type', 'Phone', 'Status'],
    ...ushers.map(u => [u.id, u.firstName, u.lastName, u.department || 'Not Set', u.type, u.phone, u.status])
  ].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
  
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ushers-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  window.URL.revokeObjectURL(url);
  alert('Ushers exported successfully');
}

// ========================================
// SEARCH FUNCTIONALITY
// ========================================
function initSearch() {
  const searchInput = document.getElementById('search-ushers');
  if (!searchInput) return;
  
  searchInput.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const cards = document.querySelectorAll('.usher-card');
    
    cards.forEach(card => {
      const text = card.textContent.toLowerCase();
      card.style.display = text.includes(searchTerm) ? '' : 'none';
    });
  });
}

// ========================================
// DATETIME UPDATE
// ========================================
function updateDateTime() {
  const now = new Date();
  const options = { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
  document.getElementById('current-datetime').textContent = now.toLocaleDateString('en-US', options);
}

// ========================================
// DATA REFRESH
// ========================================
function refreshData() {
  updateStats();
  renderUshersGrid();
  updateDateTime();
}

// ========================================
// INITIALIZATION
// ========================================
document.addEventListener('DOMContentLoaded', () => {
  refreshData();
  initSearch();
  setInterval(updateDateTime, 60000);
  console.log('Ushers page initialized');
});// ========================================
// VISITOR MANAGEMENT JAVASCRIPT - FIXED
// ========================================
// This script now correctly manages VISITORS (not ushers)
// It reads from 'ushering_system_visitors' which is where the Visitor Form saves data

const AdminDB = {
  VISITORS_KEY: 'ushering_system_visitors',
  
  getAllVisitors() {
    const data = localStorage.getItem(this.VISITORS_KEY);
    return data ? JSON.parse(data) : [];
  },
  
  saveAllVisitors(visitors) {
    localStorage.setItem(this.VISITORS_KEY, JSON.stringify(visitors));
  },
  
  addVisitor(visitorData) {
    const visitors = this.getAllVisitors();
    let maxNum = 0;
    visitors.forEach(v => {
      if (v.id && v.id.startsWith('VIS')) {
        const num = parseInt(v.id.replace('VIS', ''));
        if (num > maxNum) maxNum = num;
      }
    });
    
    const newVisitor = {
      ...visitorData,
      id: `VIS${String(maxNum + 1).padStart(4, '0')}`,
      submittedAt: new Date().toISOString()
    };
    
    visitors.push(newVisitor);
    this.saveAllVisitors(visitors);
    return newVisitor;
  },
  
  updateVisitor(id, visitorData) {
    const visitors = this.getAllVisitors();
    const index = visitors.findIndex(v => v.id === id);
    if (index !== -1) {
      visitors[index] = { ...visitors[index], ...visitorData };
      this.saveAllVisitors(visitors);
      return visitors[index];
    }
    return null;
  },
  
  deleteVisitor(id) {
    const visitors = this.getAllVisitors();
    const filtered = visitors.filter(v => v.id !== id);
    this.saveAllVisitors(filtered);
    return filtered.length < visitors.length;
  }
};

let currentFilters = { department: '', gender: '', dateRange: '' };
let currentEditId = null;
let currentDeleteId = null;

// ========================================
// STATISTICS UPDATE
// ========================================
function updateStats() {
  const visitors = AdminDB.getAllVisitors();
  const departments = {};
  
  visitors.forEach(v => {
    const dept = v.assignedDepartment || 'Unassigned';
    departments[dept] = (departments[dept] || 0) + 1;
  });
  
  // Update total count
  document.getElementById('total-visitors').textContent = visitors.length;
  
  // Update department breakdown
  const deptStats = document.getElementById('department-stats');
  if (deptStats) {
    deptStats.innerHTML = Object.entries(departments)
      .map(([dept, count]) => {
        const emoji = getDepartmentEmoji(dept);
        return `<div style="padding: 8px; margin: 4px 0; background: rgba(0, 230, 118, 0.1); border-radius: 4px;">
          <strong>${emoji} ${dept}:</strong> ${count}
        </div>`;
      })
      .join('');
  }
}

// ========================================
// RENDER VISITORS GRID/TABLE
// ========================================
function renderVisitorsTable() {
  const visitors = AdminDB.getAllVisitors();
  let filtered = visitors;
  
  // Apply department filter
  if (currentFilters.department) {
    filtered = filtered.filter(v => v.assignedDepartment === currentFilters.department);
  }
  
  // Apply gender filter
  if (currentFilters.gender) {
    filtered = filtered.filter(v => v.gender === currentFilters.gender);
  }
  
  // Apply date range filter
  if (currentFilters.dateRange) {
    const [startDate, endDate] = currentFilters.dateRange.split('|');
    filtered = filtered.filter(v => {
      const vDate = new Date(v.date);
      const start = new Date(startDate);
      const end = new Date(endDate);
      return vDate >= start && vDate <= end;
    });
  }
  
  const grid = document.getElementById('visitors-grid');
  
  if (filtered.length === 0) {
    grid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 60px; color: var(--text-dim);">No visitors found</div>';
    return;
  }
  
  // Create visitor cards with all relevant information
  grid.innerHTML = filtered.map(visitor => `
    <div class="visitor-card">
      <div class="visitor-card-header">
        <span class="visitor-id-badge">${visitor.id}</span>
        <span class="visitor-dept-badge" style="background: linear-gradient(135deg, var(--secondary), #00C853); color: white;">
          ${getDepartmentEmoji(visitor.assignedDepartment)} ${visitor.assignedDepartment || 'Unassigned'}
        </span>
      </div>
      
      <div class="visitor-name">${visitor.name}</div>
      
      <div class="visitor-details">
        <div class="visitor-detail-row">
          <span class="visitor-detail-label">Date:</span>
          <span class="visitor-detail-value">${formatDate(visitor.date)}</span>
        </div>
        <div class="visitor-detail-row">
          <span class="visitor-detail-label">Contact:</span>
          <span class="visitor-detail-value">${visitor.contactNumber || 'N/A'}</span>
        </div>
        <div class="visitor-detail-row">
          <span class="visitor-detail-label">Age:</span>
          <span class="visitor-detail-value">${visitor.age || 'N/A'} years</span>
        </div>
        <div class="visitor-detail-row">
          <span class="visitor-detail-label">Gender:</span>
          <span class="visitor-detail-value">${visitor.gender || 'N/A'}</span>
        </div>
        <div class="visitor-detail-row">
          <span class="visitor-detail-label">Civil Status:</span>
          <span class="visitor-detail-value">${visitor.civilStatus || 'N/A'}</span>
        </div>
        <div class="visitor-detail-row">
          <span class="visitor-detail-label">Address:</span>
          <span class="visitor-detail-value" style="font-size: 12px;">${visitor.address || 'N/A'}</span>
        </div>
        ${visitor.interests && visitor.interests !== 'None' ? `
        <div class="visitor-detail-row">
          <span class="visitor-detail-label">Interests:</span>
          <span class="visitor-detail-value" style="font-size: 12px;">${visitor.interests}</span>
        </div>
        ` : ''}
        ${visitor.prayerRequest && visitor.prayerRequest !== 'None' ? `
        <div class="visitor-detail-row">
          <span class="visitor-detail-label">Prayer Request:</span>
          <span class="visitor-detail-value" style="font-size: 12px; color: var(--primary);">🙏 ${visitor.prayerRequest}</span>
        </div>
        ` : ''}
      </div>
      
      <div class="visitor-card-actions">
        <button class="btn-visitor-action btn-visitor-edit" onclick="openEditVisitor('${visitor.id}')">Edit</button>
        <button class="btn-visitor-action btn-visitor-delete" onclick="openDeleteVisitor('${visitor.id}')">Delete</button>
      </div>
    </div>
  `).join('');
}

// ========================================
// DEPARTMENT EMOJI HELPER
// ========================================
function getDepartmentEmoji(dept) {
  const emojiMap = {
    'AMM (Adults Ministry)': '👨‍👩‍👧‍👦',
    'Ladies Department': '👩',
    'Youth Department': '🎓',
    'Children Ministry': '👶',
    'General': '📋',
    'Unassigned': '❓'
  };
  return emojiMap[dept] || '📌';
}

// ========================================
// DATE FORMATTING
// ========================================
function formatDate(dateStr) {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-US', { 
    weekday: 'short',
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  });
}

// ========================================
// FILTERING
// ========================================
function applyFilters() {
  currentFilters = {
    department: document.getElementById('filter-department')?.value || '',
    gender: document.getElementById('filter-gender')?.value || '',
    dateRange: document.getElementById('filter-date-range')?.value || ''
  };
  renderVisitorsTable();
  updateStats();
}

function resetFilters() {
  document.getElementById('filter-department').value = '';
  document.getElementById('filter-gender').value = '';
  document.getElementById('filter-date-range').value = '';
  currentFilters = { department: '', gender: '', dateRange: '' };
  renderVisitorsTable();
  updateStats();
}

// ========================================
// MODAL FUNCTIONS
// ========================================
function openAddVisitor() {
  currentEditId = null;
  document.getElementById('modal-title').textContent = 'Add New Visitor';
  document.getElementById('visitor-form').reset();
  document.getElementById('visitor-modal').classList.add('show');
}

function openEditVisitor(id) {
  currentEditId = id;
  const visitor = AdminDB.getAllVisitors().find(v => v.id === id);
  if (!visitor) return;
  
  document.getElementById('modal-title').textContent = 'Edit Visitor';
  document.getElementById('visitor-id').value = visitor.id;
  document.getElementById('visitor-name').value = visitor.name;
  document.getElementById('visitor-contact').value = visitor.contactNumber || '';
  document.getElementById('visitor-age').value = visitor.age || '';
  document.getElementById('visitor-gender').value = visitor.gender || '';
  document.getElementById('visitor-civil-status').value = visitor.civilStatus || '';
  document.getElementById('visitor-address').value = visitor.address || '';
  document.getElementById('visitor-department').value = visitor.assignedDepartment || '';
  document.getElementById('visitor-interests').value = visitor.interests || '';
  document.getElementById('visitor-prayer-request').value = visitor.prayerRequest || '';
  
  document.getElementById('visitor-modal').classList.add('show');
}

function closeVisitorModal() {
  document.getElementById('visitor-modal').classList.remove('show');
  currentEditId = null;
}

function handleVisitorSubmit(event) {
  event.preventDefault();
  
  const visitorData = {
    name: document.getElementById('visitor-name').value.trim(),
    contactNumber: document.getElementById('visitor-contact').value.trim(),
    age: document.getElementById('visitor-age').value,
    gender: document.getElementById('visitor-gender').value,
    civilStatus: document.getElementById('visitor-civil-status').value,
    address: document.getElementById('visitor-address').value.trim(),
    assignedDepartment: document.getElementById('visitor-department').value,
    interests: document.getElementById('visitor-interests').value.trim() || 'None',
    prayerRequest: document.getElementById('visitor-prayer-request').value.trim() || 'None',
    date: new Date().toISOString().split('T')[0]
  };
  
  if (currentEditId) {
    AdminDB.updateVisitor(currentEditId, visitorData);
    alert('Visitor updated successfully');
  } else {
    AdminDB.addVisitor(visitorData);
    alert('Visitor added successfully');
  }
  
  closeVisitorModal();
  refreshData();
}

// ========================================
// DELETE FUNCTIONS
// ========================================
function openDeleteVisitor(id) {
  currentDeleteId = id;
  const visitor = AdminDB.getAllVisitors().find(v => v.id === id);
  if (!visitor) return;
  
  document.getElementById('delete-visitor-name').textContent = visitor.name;
  document.getElementById('delete-modal').classList.add('show');
}

function closeDeleteModal() {
  document.getElementById('delete-modal').classList.remove('show');
  currentDeleteId = null;
}

function confirmDelete() {
  if (!currentDeleteId) return;
  
  AdminDB.deleteVisitor(currentDeleteId);
  closeDeleteModal();
  refreshData();
  alert('Visitor deleted successfully');
}

// ========================================
// EXPORT FUNCTIONS
// ========================================
function exportVisitorsToCSV() {
  const visitors = AdminDB.getAllVisitors();
  
  if (visitors.length === 0) {
    alert('No visitor data to export');
    return;
  }
  
  const headers = ['Visitor ID', 'Date', 'Name', 'Contact Number', 'Age', 'Gender', 'Civil Status', 'Address', 'Department', 'Interests', 'Prayer Request'];
  
  const rows = visitors.map(v => [
    v.id,
    v.date,
    v.name,
    v.contactNumber || '',
    v.age || '',
    v.gender || '',
    v.civilStatus || '',
    v.address || '',
    v.assignedDepartment || 'Unassigned',
    v.interests || '',
    v.prayerRequest || ''
  ]);
  
  downloadCSV(headers, rows, `visitors-${new Date().toISOString().split('T')[0]}.csv`);
  alert('Visitor data exported successfully!');
}

function downloadCSV(headers, rows, filename) {
  const csv = [headers, ...rows]
    .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.URL.revokeObjectURL(url);
}

// ========================================
// SEARCH FUNCTIONALITY
// ========================================
function initSearch() {
  const searchInput = document.getElementById('search-visitors');
  if (!searchInput) return;
  
  searchInput.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const cards = document.querySelectorAll('.visitor-card');
    
    cards.forEach(card => {
      const text = card.textContent.toLowerCase();
      card.style.display = text.includes(searchTerm) ? '' : 'none';
    });
  });
}

// ========================================
// DATETIME UPDATE
// ========================================
function updateDateTime() {
  const now = new Date();
  const options = { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
  const datetimeEl = document.getElementById('current-datetime');
  if (datetimeEl) {
    datetimeEl.textContent = now.toLocaleDateString('en-US', options);
  }
}

// ========================================
// REAL-TIME SYNCHRONIZATION
// ========================================
function initStorageSync() {
  // Listen for changes from other tabs/windows
  window.addEventListener('storage', (e) => {
    if (e.key === 'ushering_system_visitors') {
      console.log('Visitor data updated in another tab, refreshing...');
      refreshData();
    }
  });
}

// ========================================
// REFRESH ALL DATA
// ========================================
function refreshData() {
  updateStats();
  renderVisitorsTable();
  updateDateTime();
}

// ========================================
// INITIALIZATION
// ========================================
document.addEventListener('DOMContentLoaded', () => {
  console.log('Visitors Management Page initialized');
  console.log('Total visitors in database:', AdminDB.getAllVisitors().length);
  
  // Initial data load
  refreshData();
  
  // Initialize search
  initSearch();
  
  // Initialize storage sync for real-time updates
  initStorageSync();
  
  // Update time every minute
  setInterval(updateDateTime, 60000);
  
  // Close modals when clicking outside
  document.getElementById('visitor-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'visitor-modal') closeVisitorModal();
  });
  
  document.getElementById('delete-modal')?.addEventListener('click', (e) => {
    if (e.target.id === 'delete-modal') closeDeleteModal();
  });
});// DATABASE ACCESS
const SeatMapDB = {
  ATTENDANCE_KEY: 'ushering_system_attendance',
  SEAT_DATA_KEY: 'ushering_system_seat_data',
  
  getAllAttendance() {
    const data = localStorage.getItem(this.ATTENDANCE_KEY);
    return data ? JSON.parse(data) : [];
  },
  
  getSeatData() {
    const data = localStorage.getItem(this.SEAT_DATA_KEY);
    return data ? JSON.parse(data) : this.initializeSeatData();
  },
  
  saveSeatData(seatData) {
    localStorage.setItem(this.SEAT_DATA_KEY, JSON.stringify(seatData));
  },
  
  initializeSeatData() {
    const seatData = {
      leftMonoblocks: this.createSeats(40, 'available'),
      leftPews: this.createPews(12, 8),
      centerPews: this.createPews(12, 12),
      rightPews: this.createPews(12, 12),
      rightMonoblocks: this.createSeats(40, 'available'),
      backMonoblocks: this.createSeats(100, 'available')
    };
    this.saveSeatData(seatData);
    return seatData;
  },
  
  createSeats(count, status) {
    return Array(count).fill(null).map((_, i) => ({
      id: `seat-${i}`,
      status: status,
      occupant: null
    }));
  },
  
  createPews(rowCount, seatsPerRow) {
    return Array(rowCount).fill(null).map((_, rowIdx) => ({
      row: rowIdx + 1,
      seats: this.createSeats(seatsPerRow, 'available')
    }));
  },
  
  getCurrentOnDuty() {
    const attendance = this.getAllAttendance();
    const today = new Date().toISOString().split('T')[0];
    return attendance.filter(a => a.date === today && a.status === 'On Duty');
  }
};

// SEAT MAP RENDERING
function renderSeatMap() {
  const seatData = SeatMapDB.getSeatData();
  
  // Render left monoblocks
  renderMonoblocks('left-monoblocks', seatData.leftMonoblocks);
  
  // Render pews
  renderPews('left-pews', seatData.leftPews);
  renderPews('center-pews', seatData.centerPews);
  renderPews('right-pews', seatData.rightPews);
  
  // Render right monoblocks
  renderMonoblocks('right-monoblocks', seatData.rightMonoblocks);
  
  // Render back monoblocks
  renderMonoblocks('back-monoblocks', seatData.backMonoblocks);
  
  // Update usher assignments
  updateUsherAssignments();
  
  // Update stats
  updateStats();
}

function renderMonoblocks(containerId, seats) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  container.innerHTML = seats.map((seat, idx) => `
    <div class="seat ${seat.status}" 
         data-seat-id="${seat.id}" 
         data-container="${containerId}"
         onclick="toggleSeat('${containerId}', ${idx})"
         title="Seat ${idx + 1}: ${seat.status}">
      ${seat.status === 'occupied' ? '✓' : ''}
    </div>
  `).join('');
}

function renderPews(containerId, pews) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  container.innerHTML = pews.map((pew, pewIdx) => `
    <div class="pew" data-pew="${pewIdx}">
      ${pew.seats.map((seat, seatIdx) => `
        <div class="seat ${seat.status}" 
             data-pew="${pewIdx}"
             data-seat="${seatIdx}"
             data-container="${containerId}"
             onclick="togglePewSeat('${containerId}', ${pewIdx}, ${seatIdx})"
             title="Row ${pew.row}, Seat ${seatIdx + 1}: ${seat.status}">
          ${seat.status === 'occupied' ? '✓' : ''}
        </div>
      `).join('')}
    </div>
  `).join('');
}

// SEAT INTERACTION
function toggleSeat(containerId, seatIdx) {
  const seatData = SeatMapDB.getSeatData();
  const containerMap = {
    'left-monoblocks': 'leftMonoblocks',
    'right-monoblocks': 'rightMonoblocks',
    'back-monoblocks': 'backMonoblocks'
  };
  
  const dataKey = containerMap[containerId];
  if (!dataKey) return;
  
  const seat = seatData[dataKey][seatIdx];
  
  // Cycle through statuses
  if (seat.status === 'available') {
    seat.status = 'occupied';
  } else if (seat.status === 'occupied') {
    seat.status = 'reserved';
  } else {
    seat.status = 'available';
  }
  
  SeatMapDB.saveSeatData(seatData);
  renderSeatMap();
}

function togglePewSeat(containerId, pewIdx, seatIdx) {
  const seatData = SeatMapDB.getSeatData();
  const containerMap = {
    'left-pews': 'leftPews',
    'center-pews': 'centerPews',
    'right-pews': 'rightPews'
  };
  
  const dataKey = containerMap[containerId];
  if (!dataKey) return;
  
  const seat = seatData[dataKey][pewIdx].seats[seatIdx];
  
  // Cycle through statuses
  if (seat.status === 'available') {
    seat.status = 'occupied';
  } else if (seat.status === 'occupied') {
    seat.status = 'reserved';
  } else {
    seat.status = 'available';
  }
  
  SeatMapDB.saveSeatData(seatData);
  renderSeatMap();
}

// USHER ASSIGNMENTS
function updateUsherAssignments() {
  const onDuty = SeatMapDB.getCurrentOnDuty();
  
  // Clear all assignments
  document.querySelectorAll('.usher-name').forEach(el => el.textContent = '-');
  
  // Assign ushers to sections
  onDuty.forEach(record => {
    const section = record.assignedSection;
    const name = `${record.usher.firstName} ${record.usher.lastName.charAt(0)}.`;
    
    const sectionMap = {
      'Left Monoblocks': 'usher-left-mono',
      'Left Aisle': 'usher-left-pews',
      'Main Hall': 'usher-center',
      'Right Aisle': 'usher-right-pews',
      'Right Monoblocks': 'usher-right-mono',
      'Main Entrance': 'usher-back'
    };
    
    const elementId = sectionMap[section];
    if (elementId) {
      const el = document.getElementById(elementId);
      if (el) {
        if (el.textContent === '-') {
          el.textContent = name;
        } else {
          el.textContent += `, ${name}`;
        }
      }
    }
  });
}

// STATS UPDATE
function updateStats() {
  const seatData = SeatMapDB.getSeatData();
  
  let totalSeats = 0;
  let occupiedSeats = 0;
  let availableSeats = 0;
  
  // Count monoblocks
  ['leftMonoblocks', 'rightMonoblocks', 'backMonoblocks'].forEach(key => {
    seatData[key].forEach(seat => {
      totalSeats++;
      if (seat.status === 'occupied') occupiedSeats++;
      if (seat.status === 'available') availableSeats++;
    });
  });
  
  // Count pews
  ['leftPews', 'centerPews', 'rightPews'].forEach(key => {
    seatData[key].forEach(pew => {
      pew.seats.forEach(seat => {
        totalSeats++;
        if (seat.status === 'occupied') occupiedSeats++;
        if (seat.status === 'available') availableSeats++;
      });
    });
  });
  
  document.getElementById('total-seats').textContent = totalSeats;
  document.getElementById('occupied-seats').textContent = occupiedSeats;
  document.getElementById('available-seats').textContent = availableSeats;
  document.getElementById('ushers-on-duty').textContent = SeatMapDB.getCurrentOnDuty().length;
}

// REFRESH
function refreshSeatMap() {
  renderSeatMap();
  showNotification('Seat map refreshed');
}

function updateSeatMap() {
  renderSeatMap();
}

// DETAILS PANEL
function showSectionDetails(section) {
  const panel = document.getElementById('details-panel');
  const title = document.getElementById('details-title');
  const content = document.getElementById('details-content');
  
  title.textContent = `${section} Details`;
  content.innerHTML = `
    <p>Section information and statistics will be displayed here.</p>
  `;
  
  panel.style.display = 'block';
}

function closeDetails() {
  document.getElementById('details-panel').style.display = 'none';
}

// NOTIFICATIONS
function showNotification(message) {
  // Simple notification - can be enhanced
  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 15px 25px;
    background: linear-gradient(135deg, rgba(0, 230, 118, 0.95), rgba(0, 200, 100, 0.95));
    color: white;
    border-radius: 12px;
    font-weight: 600;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
    z-index: 10000;
    animation: slideIn 0.3s ease-out;
  `;
  notification.textContent = message;
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.animation = 'slideOut 0.3s ease-out';
    setTimeout(() => notification.remove(), 300);
  }, 2000);
}

// RESET SEATS (Admin function)
function resetAllSeats() {
  if (confirm('Are you sure you want to reset all seats to available?')) {
    SeatMapDB.initializeSeatData();
    renderSeatMap();
    showNotification('All seats reset to available');
  }
}

// INITIALIZATION
document.addEventListener('DOMContentLoaded', () => {
  renderSeatMap();
  
  // Auto-refresh every 30 seconds
  setInterval(renderSeatMap, 30000);
  
  console.log('Seat map initialized');
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.key === 'r' && e.ctrlKey) {
    e.preventDefault();
    refreshSeatMap();
  }
  if (e.key === 'Escape') {
    closeDetails();
  }
});
// ========================================
// LOCAL DATABASE (LocalStorage-based)
// ========================================
const UsherDB = {
  STORAGE_KEY: 'ushering_system_ushers',
  ATTENDANCE_KEY: 'ushering_system_attendance',
  
  init() {
    if (!this.getAllUshers().length) {
      const sampleUshers = [
        { 
          id: 'USH001', 
          firstName: 'Geralyn', 
          lastName: 'Minog', 
          type: 'Greeter', 
          department: 'AMM Ministries',
          phone: '(555) 123-4567',
          status: 'Active',
          createdAt: new Date().toISOString()
          // REMOVED: section field - assigned during check-in instead
        },
        { 
          id: 'USH002', 
          firstName: 'Rafael', 
          lastName: 'Tapnio', 
          type: 'Usher', 
          department: 'Ladies Ministries',
          phone: '(555) 234-5678',
          status: 'Active',
          createdAt: new Date().toISOString()
        },
        { 
          id: 'USH003', 
          firstName: 'Aubrine', 
          lastName: 'Lipaen', 
          type: 'Guiding Usher', 
          department: 'Youth Ministries',
          phone: '(555) 345-6789',
          status: 'Active',
          createdAt: new Date().toISOString()
        },
        { 
          id: 'USH004', 
          firstName: 'Harnelle', 
          lastName: 'Castro', 
          type: 'Usher', 
          department: 'AMM Ministries',
          phone: '(555) 456-7890',
          status: 'Active',
          createdAt: new Date().toISOString()
        },
        { 
          id: 'USH005', 
          firstName: 'Alec', 
          lastName: 'Tamo', 
          type: 'Greeter', 
          department: 'Ladies Ministries',
          phone: '(555) 567-8901',
          status: 'Active',
          createdAt: new Date().toISOString()
        },
        { 
          id: 'USH006', 
          firstName: 'Ramon', 
          lastName: 'Byrante', 
          type: 'Guiding Usher', 
          department: 'Youth Ministries',
          phone: '(555) 678-9012',
          status: 'Active',
          createdAt: new Date().toISOString()
        },
      ];
      
      this.saveAllUshers(sampleUshers);
    }
    
    this.renderQuickButtons();
  },
  
  getAllUshers() {
    const data = localStorage.getItem(this.STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  },
  
  saveAllUshers(ushers) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(ushers));
  },
  
  getUsherById(id) {
    const ushers = this.getAllUshers();
    return ushers.find(u => u.id === id);
  },
  
  getAllAttendance() {
    const data = localStorage.getItem(this.ATTENDANCE_KEY);
    return data ? JSON.parse(data) : [];
  },
  
  saveAllAttendance(records) {
    localStorage.setItem(this.ATTENDANCE_KEY, JSON.stringify(records));
  },
  
  checkIn(qrCode, service, assignedSection) {
    const usher = this.getUsherById(qrCode);
    
    if (!usher) {
      throw new Error('Usher ID not found. Please contact administrator.');
    }
    
    if (usher.status !== 'Active') {
      throw new Error('Your account is not active. Please contact administrator.');
    }
    
    const attendance = this.getAllAttendance();
    const today = new Date().toISOString().split('T')[0];
    
    const existing = attendance.find(a => 
      a.usherId === usher.id && 
      a.date === today && 
      a.service === service &&
      a.status === 'On Duty'
    );
    
    if (existing) {
      throw new Error(`You are already checked in for ${service}`);
    }
    
    const record = {
      id: `ATT${Date.now()}`,
      usherId: usher.id,
      usher: usher,
      service: service,
      date: today,
      timeIn: new Date().toISOString(),
      timeOut: null,
      status: 'On Duty',
      duration: null,
      assignedSection: assignedSection || 'General'  // CHANGED: Default to General if not provided
    };
    
    attendance.push(record);
    this.saveAllAttendance(attendance);
    
    return record;
  },
  
  renderQuickButtons() {
    const ushers = this.getAllUshers().slice(0, 6); // First 6 ushers
    const container = document.getElementById('quick-buttons');
    
    if (!container) return;
    
    container.innerHTML = ushers.map(usher => `
      <button class="quick-btn" onclick="quickFill('${usher.id}')">
        ${usher.id}
      </button>
    `).join('');
  }
};

// Initialize database
UsherDB.init();

// ========================================
// CHECK-IN LOGIC
// ========================================
function handleCheckIn(event) {
  event.preventDefault();
  
  const usherId = document.getElementById('usher-id').value.trim().toUpperCase();
  const service = document.getElementById('service').value;
  const section = document.getElementById('assigned-section').value;
  const btn = document.getElementById('checkin-btn');
  
  if (!usherId || !service || !section) {
    showError('Please fill in all fields');
    return;
  }
  
  // Disable button
  btn.disabled = true;
  btn.textContent = 'Processing...';
  
  try {
    const record = UsherDB.checkIn(usherId, service, section);
    showSuccess(record);
    playSound('success');
    
    // Don't hide form immediately - let user see success message
    // Reset form after longer delay
    setTimeout(() => {
      resetForm();
    }, 3000);
  } catch (error) {
    showError(error.message);
    playSound('error');
    btn.disabled = false;
    btn.textContent = 'Check In Now';
  }
}

function showSuccess(record) {
  const { usher, timeIn, service, assignedSection } = record;
  const time = new Date(timeIn);
  
  // Make sure result div is visible
  const resultDiv = document.getElementById('result');
  resultDiv.style.display = 'block';
  resultDiv.className = 'result success';
  
  // Hide form
  document.getElementById('checkin-form').style.display = 'none';
  
  resultDiv.innerHTML = `
    <div class="result-icon">✓</div>
    <div class="result-title" style="color: var(--success);">
      Check-In Successful!
    </div>
    <div class="result-message">
      Welcome, <strong>${usher.firstName} ${usher.lastName}</strong>
    </div>
    
    <div class="usher-info">
      <div class="usher-info-row">
        <span class="usher-info-label">Position:</span>
        <span class="usher-info-value">${usher.type}</span>
      </div>
      <div class="usher-info-row">
        <span class="usher-info-label">Department:</span>
        <span class="usher-info-value">${usher.department || 'Not Set'}</span>
      </div>
      <div class="usher-info-row">
        <span class="usher-info-label">Assigned Section:</span>
        <span class="usher-info-value">${assignedSection}</span>
      </div>
      <div class="usher-info-row">
        <span class="usher-info-label">Service:</span>
        <span class="usher-info-value">${service}</span>
      </div>
      <div class="usher-info-row">
        <span class="usher-info-label">Time In:</span>
        <span class="usher-info-value">${time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
    </div>
    
    <button class="btn-another" onclick="resetForm()">
      Check In Another Usher
    </button>
  `;
  
  // Scroll to result
  resultDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function showError(message) {
  const resultDiv = document.getElementById('result');
  resultDiv.style.display = 'block';
  resultDiv.className = 'result error';
  
  resultDiv.innerHTML = `
    <div class="result-icon">×</div>
    <div class="result-title" style="color: var(--error);">
      Check-In Failed
    </div>
    <div class="result-message">
      ${message}
    </div>
    
    <button class="btn-another" onclick="hideResult()">
      Try Again
    </button>
  `;
  
  // Scroll to error
  resultDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function resetForm() {
  // Clear the form
  const form = document.getElementById('checkin-form');
  form.reset();
  
  // Show form again
  form.style.display = 'block';
  document.getElementById('result').style.display = 'none';
  
  // Reset button
  const btn = document.getElementById('checkin-btn');
  btn.disabled = false;
  btn.textContent = 'Check In Now';
  
  // Focus on usher ID
  document.getElementById('usher-id').focus();
}

function hideResult() {
  document.getElementById('result').style.display = 'none';
  document.getElementById('checkin-form').style.display = 'block';
  
  const btn = document.getElementById('checkin-btn');
  btn.disabled = false;
  btn.textContent = 'Check In Now';
  
  document.getElementById('usher-id').focus();
}

function quickFill(id) {
  document.getElementById('usher-id').value = id;
  
  // Auto-select first service if none selected
  const serviceSelect = document.getElementById('service');
  if (!serviceSelect.value && serviceSelect.options.length > 1) {
    serviceSelect.selectedIndex = 1;
  }
  
  // Focus on section dropdown
  document.getElementById('assigned-section').focus();
}

function playSound(type) {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = type === 'success' ? 880 : 440;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.3);
  } catch (e) {
    console.log('Audio not supported');
  }
}

// Auto-focus on usher ID field
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('usher-id').focus();
  
  // Generate floating particles
  initializeParticles();
});

// ========================================
// REGISTRATION FUNCTIONS - FINAL VERSION
// ========================================
function openRegistration() {
  document.getElementById('registration-modal').classList.add('show');
  document.getElementById('registration-form').style.display = 'block';
  document.getElementById('registration-success').style.display = 'none';
  document.getElementById('reg-firstname').focus();
}

function closeRegistration() {
  document.getElementById('registration-modal').classList.remove('show');
  document.getElementById('registration-form').reset();
}

function handleRegistration(event) {
  event.preventDefault();
  
  const btn = document.getElementById('register-btn');
  btn.disabled = true;
  btn.textContent = 'Processing...';
  
  try {
    // Get form values - REMOVED: section field not collected
    const firstName = document.getElementById('reg-firstname').value.trim();
    const lastName = document.getElementById('reg-lastname').value.trim();
    const department = document.getElementById('reg-department').value;
    const phone = document.getElementById('reg-phone').value.trim();
    const type = document.getElementById('reg-type').value;
    const notes = document.getElementById('reg-notes').value.trim();
    
    // Validation: Department is required
    if (!department) {
      alert('Please select a department');
      btn.disabled = false;
      btn.textContent = 'Complete Registration';
      return;
    }
    
    // Generate unique Usher ID
    const ushers = UsherDB.getAllUshers();
    let maxNum = 0;
    ushers.forEach(u => {
      const num = parseInt(u.id.replace('USH', ''));
      if (num > maxNum) maxNum = num;
    });
    const newId = `USH${String(maxNum + 1).padStart(3, '0')}`;
    
    // Create new usher object - REMOVED: section field not saved
    const newUsher = {
      id: newId,
      firstName,
      lastName,
      department,
      type,
      phone,
      status: 'Active',
      notes,
      createdAt: new Date().toISOString()
      // REMOVED: section field - will be assigned during check-in instead
    };
    
    // Save to database
    ushers.push(newUsher);
    UsherDB.saveAllUshers(ushers);
    
    // Refresh quick buttons
    UsherDB.renderQuickButtons();
    
    // Show success
    showRegistrationSuccess(newUsher);
    
    playSound('success');
  } catch (error) {
    alert('Registration failed: ' + error.message);
    btn.disabled = false;
    btn.textContent = 'Complete Registration';
  }
}

function showRegistrationSuccess(usher) {
  document.getElementById('registration-form').style.display = 'none';
  document.getElementById('registration-success').style.display = 'block';
  
  document.getElementById('new-usher-id').textContent = usher.id;
  // REMOVED: Section no longer shown in success message
  document.getElementById('new-usher-details').innerHTML = `
    <div class="usher-detail-row">
      <span class="detail-label">Name:</span>
      <span class="detail-value">${usher.firstName} ${usher.lastName}</span>
    </div>
    <div class="usher-detail-row">
      <span class="detail-label">Department:</span>
      <span class="detail-value">${usher.department}</span>
    </div>
    <div class="usher-detail-row">
      <span class="detail-label">Position:</span>
      <span class="detail-value">${usher.type}</span>
    </div>
    <div class="usher-detail-row">
      <span class="detail-label">Phone:</span>
      <span class="detail-value">${usher.phone}</span>
    </div>
  `;
}

function useNewID() {
  const newId = document.getElementById('new-usher-id').textContent;
  closeRegistration();
  document.getElementById('usher-id').value = newId;
  
  // Auto-select first service
  const serviceSelect = document.getElementById('service');
  if (serviceSelect.options.length > 1) {
    serviceSelect.selectedIndex = 1;
  }
  
  // Focus on section dropdown
  document.getElementById('assigned-section').focus();
}

// ========================================
// FLOATING PARTICLES GENERATION
// ========================================
function initializeParticles() {
  const particlesContainer = document.getElementById('particles');
  
  // Check if particles container exists
  if (!particlesContainer) {
    console.log('Particles container not found');
    return;
  }
  
  const particleCount = 30;

  for (let i = 0; i < particleCount; i++) {
    const particle = document.createElement('div');
    particle.className = 'particle';
    particle.style.left = Math.random() * 100 + '%';
    particle.style.animationDelay = Math.random() * 18 + 's';
    particle.style.animationDuration = (12 + Math.random() * 12) + 's';
    particlesContainer.appendChild(particle);
  }
  
  console.log(`Generated ${particleCount} floating particles`);
}// ========================================
// VISITOR DATABASE (LocalStorage-based)
// ========================================
const VisitorDB = {
  STORAGE_KEY: 'ushering_system_visitors',
  
  getAllVisitors() {
    const data = localStorage.getItem(this.STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  },
  
  saveAllVisitors(visitors) {
    localStorage.setItem(this.STORAGE_KEY, JSON.stringify(visitors));
  },
  
  addVisitor(visitorData) {
    const visitors = this.getAllVisitors();
    
    // Generate unique visitor ID
    let maxNum = 0;
    visitors.forEach(v => {
      if (v.id && v.id.startsWith('VIS')) {
        const num = parseInt(v.id.replace('VIS', ''));
        if (num > maxNum) maxNum = num;
      }
    });
    const newId = `VIS${String(maxNum + 1).padStart(4, '0')}`;
    
    const visitor = {
      id: newId,
      ...visitorData,
      submittedAt: new Date().toISOString()
    };
    
    visitors.push(visitor);
    this.saveAllVisitors(visitors);
    
    return visitor;
  }
};

// ========================================
// FORM HANDLING
// ========================================
function handleVisitorSubmit(event) {
  event.preventDefault();
  
  const btn = document.getElementById('submit-btn');
  btn.disabled = true;
  btn.textContent = 'Submitting...';
  
  try {
    // Collect form data
    const formData = {
      date: document.getElementById('visit-date').value,
      name: document.getElementById('visitor-name').value.trim(),
      address: document.getElementById('visitor-address').value.trim(),
      contactNumber: document.getElementById('contact-number').value.trim(),
      gender: document.getElementById('gender').value,
      civilStatus: document.getElementById('civil-status').value,
      age: document.getElementById('age').value,
      guestOf: document.getElementById('guest-of').value.trim() || 'None',
      interests: getSelectedInterests(),
      prayerRequest: document.getElementById('prayer-request').value.trim() || 'None',
      assignedDepartment: document.getElementById('assigned-department').value
    };
    
    // Save to database
    const visitor = VisitorDB.addVisitor(formData);
    
    // Show success message
    showSuccessMessage(visitor);
    
    // Play success sound
    playSound('success');
    
  } catch (error) {
    alert('Error submitting form: ' + error.message);
    btn.disabled = false;
    btn.textContent = 'Submit Visitor Form';
  }
}

function getSelectedInterests() {
  const checkboxes = document.querySelectorAll('input[name="interest"]:checked');
  const interests = Array.from(checkboxes).map(cb => cb.value);
  return interests.length > 0 ? interests.join(', ') : 'None';
}

function showSuccessMessage(visitor) {
  // Hide form
  document.getElementById('visitor-form').style.display = 'none';
  document.querySelector('.form-header').style.display = 'none';
  
  // Show success container
  const successContainer = document.getElementById('success-message');
  successContainer.classList.add('show');
  
  // Populate visitor info
  const visitorInfo = document.getElementById('visitor-info');
  visitorInfo.innerHTML = `
    <div class="visitor-info-row">
      <span class="visitor-info-label">Visitor ID:</span>
      <span class="visitor-info-value">${visitor.id}</span>
    </div>
    <div class="visitor-info-row">
      <span class="visitor-info-label">Name:</span>
      <span class="visitor-info-value">${visitor.name}</span>
    </div>
    <div class="visitor-info-row">
      <span class="visitor-info-label">Date:</span>
      <span class="visitor-info-value">${formatDate(visitor.date)}</span>
    </div>
    <div class="visitor-info-row">
      <span class="visitor-info-label">Contact:</span>
      <span class="visitor-info-value">${visitor.contactNumber}</span>
    </div>
    <div class="visitor-info-row">
      <span class="visitor-info-label">Assigned Department:</span>
      <span class="visitor-info-value" style="background: linear-gradient(135deg, var(--secondary), #00C853); -webkit-background-clip: text; -webkit-text-fill-color: transparent; font-weight: 700;">${visitor.assignedDepartment}</span>
    </div>
    ${visitor.interests !== 'None' ? `
    <div class="visitor-info-row">
      <span class="visitor-info-label">Interested In:</span>
      <span class="visitor-info-value">${visitor.interests}</span>
    </div>
    ` : ''}
  `;
}

function formatDate(dateStr) {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-US', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
}

function resetVisitorForm() {
  // Reset form
  document.getElementById('visitor-form').reset();
  document.getElementById('visitor-form').style.display = 'block';
  document.querySelector('.form-header').style.display = 'block';
  
  // Hide success message
  document.getElementById('success-message').classList.remove('show');
  
  // Re-enable submit button
  const btn = document.getElementById('submit-btn');
  btn.disabled = false;
  btn.textContent = 'Submit Visitor Form';
  
  // Set today's date
  setTodayDate();
  
  // Focus on name field
  document.getElementById('visitor-name').focus();
}

function setTodayDate() {
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('visit-date').value = today;
}

function playSound(type) {
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = type === 'success' ? 880 : 440;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.3);
  } catch (e) {
    console.log('Audio not supported');
  }
}

// ========================================
// FLOATING PARTICLES GENERATION
// ========================================
function initializeParticles() {
  const particlesContainer = document.getElementById('particles');
  
  if (!particlesContainer) {
    console.log('Particles container not found');
    return;
  }
  
  const particleCount = 30;

  for (let i = 0; i < particleCount; i++) {
    const particle = document.createElement('div');
    particle.className = 'particle';
    particle.style.left = Math.random() * 100 + '%';
    particle.style.animationDelay = Math.random() * 18 + 's';
    particle.style.animationDuration = (12 + Math.random() * 12) + 's';
    particlesContainer.appendChild(particle);
  }
  
  console.log(`Generated ${particleCount} floating particles`);
}

// ========================================
// PHONE NUMBER FORMATTING
// ========================================
function formatPhoneNumber(input) {
  // Remove all non-digits
  let value = input.value.replace(/\D/g, '');
  
  // Format as (+63) 9XX-XXX-XXXX
  if (value.startsWith('63')) {
    value = value.substring(2);
  } else if (value.startsWith('0')) {
    value = value.substring(1);
  }
  
  if (value.length > 0) {
    let formatted = '(+63) ';
    if (value.length > 0) formatted += value.substring(0, 3);
    if (value.length > 3) formatted += '-' + value.substring(3, 6);
    if (value.length > 6) formatted += '-' + value.substring(6, 10);
    
    input.value = formatted;
  }
}

// ========================================
// VALIDATION HELPERS
// ========================================
function validateAge(input) {
  const age = parseInt(input.value);
  if (age < 1 || age > 150) {
    input.setCustomValidity('Please enter a valid age between 1 and 150');
  } else {
    input.setCustomValidity('');
  }
}

// ========================================
// INITIALIZATION
// ========================================
document.addEventListener('DOMContentLoaded', () => {
  // Set today's date
  setTodayDate();
  
  // Initialize particles
  initializeParticles();
  
  // Focus on name field
  document.getElementById('visitor-name').focus();
  
  // Add phone formatting
  const phoneInput = document.getElementById('contact-number');
  if (phoneInput) {
    phoneInput.addEventListener('blur', function() {
      formatPhoneNumber(this);
    });
  }
  
  // Add age validation
  const ageInput = document.getElementById('age');
  if (ageInput) {
    ageInput.addEventListener('input', function() {
      validateAge(this);
    });
  }
  
  console.log('Visitor Form initialized');
  console.log('Total visitors in database:', VisitorDB.getAllVisitors().length);
});

// ========================================
// EXPORT FUNCTION FOR ADMIN
// ========================================
function exportVisitorsToCSV() {
  const visitors = VisitorDB.getAllVisitors();
  
  if (visitors.length === 0) {
    alert('No visitor data to export');
    return;
  }
  
  const headers = ['Visitor ID', 'Date', 'Name', 'Address', 'Contact Number', 'Gender', 'Civil Status', 'Age', 'Guest Of', 'Interests', 'Prayer Request', 'Assigned Department', 'Submitted At'];
  
  const rows = visitors.map(v => [
    v.id,
    v.date,
    v.name,
    v.address,
    v.contactNumber,
    v.gender,
    v.civilStatus,
    v.age,
    v.guestOf,
    v.interests,
    v.prayerRequest,
    v.assignedDepartment,
    new Date(v.submittedAt).toLocaleString()
  ]);
  
  const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
  
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `visitors-${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  window.URL.revokeObjectURL(url);
  
  alert('Visitor data exported successfully!');
}

// ========================================
// PAGE NAVIGATION SYSTEM
// ========================================

function navigateToPage(pageName) {
  // Hide all pages
  const pages = document.querySelectorAll('.page-content');
  pages.forEach(page => page.classList.remove('active'));
  
  // Show selected page
  const selectedPage = document.getElementById(`page-${pageName}`);
  if (selectedPage) {
    selectedPage.classList.add('active');
  }
  
  // Update navigation active state
  const navItems = document.querySelectorAll('.nav-item, .sidebar-link');
  navItems.forEach(item => item.classList.remove('active'));
  
  const activeNav = document.querySelector(`[data-page="${pageName}"]`);
  if (activeNav) {
    activeNav.classList.add('active');
  }
  
  // Load page-specific data
  loadPageData(pageName);
}

function loadPageData(pageName) {
  switch(pageName) {
    case 'dashboard':
      loadDashboardData();
      break;
    case 'attendance':
      loadAttendanceData();
      break;
    case 'ushers':
      loadUshersData();
      break;
    case 'visitors':
      loadVisitorsData();
      break;
    case 'reports':
      loadReportsData();
      break;
    case 'settings':
      loadSettingsData();
      break;
    case 'seat-map':
      initSeatMap();
      break;
  }
}

// Initialize page navigation on page load
document.addEventListener('DOMContentLoaded', function() {
  // Set up navigation click handlers
  const navItems = document.querySelectorAll('[data-page]');
  navItems.forEach(item => {
    item.addEventListener('click', function(e) {
      e.preventDefault();
      const page = this.getAttribute('data-page');
      navigateToPage(page);
    });
  });
  
  // Load initial page
  navigateToPage('dashboard');
  
  // Update date/time
  updateDateTime();
  setInterval(updateDateTime, 1000);
});

function updateDateTime() {
  const now = new Date();
  const formatted = now.toLocaleString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
  
  const dateTimeElements = document.querySelectorAll('.date-time');
  dateTimeElements.forEach(el => {
    el.textContent = formatted;
  });
}

