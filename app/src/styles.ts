export const css = `
/* Reset & Base */
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Hiragino Sans', sans-serif;
  line-height: 1.6;
  color: #333;
  background-color: #f5f5f5;
}

a {
  color: #0066cc;
  text-decoration: none;
}

a:hover {
  text-decoration: underline;
}

button {
  font-family: inherit;
  cursor: pointer;
}

input, select, textarea {
  font-family: inherit;
  font-size: 16px;
}

/* App Container */
.app-container {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-container.admin {
  background-color: #f0f2f5;
}

/* Header */
.header {
  background-color: #fff;
  border-bottom: 1px solid #e0e0e0;
  padding: 0.75rem 1rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  position: sticky;
  top: 0;
  z-index: 100;
}

.header-title {
  font-size: 1.125rem;
  font-weight: 600;
  flex: 1;
}

.header-user {
  font-size: 0.875rem;
  color: #666;
}

/* Main Content */
.main-content {
  flex: 1;
  padding: 1rem;
  max-width: 480px;
  margin: 0 auto;
  width: 100%;
}

.admin-content {
  max-width: 1200px;
}

/* Menu */
.menu-container {
  position: relative;
}

.menu-toggle {
  background: none;
  border: none;
  padding: 0.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
}

.menu-icon {
  display: block;
  width: 24px;
  height: 2px;
  background-color: #333;
  position: relative;
}

.menu-icon::before,
.menu-icon::after {
  content: '';
  position: absolute;
  width: 24px;
  height: 2px;
  background-color: #333;
  left: 0;
}

.menu-icon::before {
  top: -7px;
}

.menu-icon::after {
  top: 7px;
}

.menu-drawer {
  position: fixed;
  top: 0;
  left: -280px;
  width: 280px;
  height: 100vh;
  background-color: #fff;
  box-shadow: 2px 0 8px rgba(0, 0, 0, 0.15);
  transition: left 0.3s ease;
  z-index: 1001;
  overflow-y: auto;
}

.menu-drawer.open {
  left: 0;
}

.menu-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.3s ease;
  z-index: 1000;
}

.menu-drawer.open ~ .menu-overlay {
  opacity: 1;
  visibility: visible;
}

.menu-header {
  padding: 1.5rem 1rem;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.menu-user-name {
  font-weight: 600;
  font-size: 1rem;
  margin-bottom: 0.25rem;
}

.menu-user-id,
.menu-paid-leave {
  font-size: 0.875rem;
  color: #666;
}

.menu-close {
  background: none;
  border: none;
  font-size: 1.5rem;
  color: #666;
  padding: 0;
  line-height: 1;
}

.menu-nav {
  padding: 0.5rem 0;
}

.menu-section {
  padding: 0.5rem 0;
  border-bottom: 1px solid #e0e0e0;
}

.menu-section:last-child {
  border-bottom: none;
}

.menu-section-title {
  padding: 0.5rem 1rem;
  font-size: 0.75rem;
  color: #999;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.menu-item {
  display: block;
  padding: 0.75rem 1rem;
  color: #333;
  text-decoration: none;
}

.menu-item:hover {
  background-color: #f5f5f5;
  text-decoration: none;
}

/* Toast */
.toast {
  position: fixed;
  bottom: 1rem;
  left: 50%;
  transform: translateX(-50%);
  padding: 0.75rem 1rem;
  border-radius: 8px;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 2000;
  animation: toast-in 0.3s ease;
}

@keyframes toast-in {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}

.toast-success {
  background-color: #10b981;
  color: #fff;
}

.toast-error {
  background-color: #ef4444;
  color: #fff;
}

.toast-message {
  flex: 1;
}

.toast-close {
  background: none;
  border: none;
  color: inherit;
  font-size: 1.25rem;
  opacity: 0.7;
  padding: 0;
}

.toast-close:hover {
  opacity: 1;
}

/* Spinner */
.spinner {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.spinner-inner {
  width: 24px;
  height: 24px;
  border: 3px solid #e0e0e0;
  border-top-color: #0066cc;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.spinner-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(255, 255, 255, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1500;
}

.htmx-indicator {
  display: none;
}

.htmx-request .htmx-indicator,
.htmx-request.htmx-indicator {
  display: flex;
}

/* Modal */
.modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  display: none;
  align-items: center;
  justify-content: center;
  z-index: 1500;
}

.modal.open {
  display: flex;
}

.modal-backdrop {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.5);
}

.modal-content {
  position: relative;
  background-color: #fff;
  border-radius: 8px;
  max-width: 480px;
  width: calc(100% - 2rem);
  max-height: calc(100vh - 2rem);
  overflow-y: auto;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
}

.modal-header {
  padding: 1rem;
  border-bottom: 1px solid #e0e0e0;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.modal-title {
  font-size: 1.125rem;
  font-weight: 600;
}

.modal-close {
  background: none;
  border: none;
  font-size: 1.5rem;
  color: #666;
  padding: 0;
  line-height: 1;
}

.modal-body {
  padding: 1rem;
}

/* Buttons */
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.2s, opacity 0.2s;
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-primary {
  background-color: #0066cc;
  color: #fff;
}

.btn-primary:hover:not(:disabled) {
  background-color: #0052a3;
}

.btn-secondary {
  background-color: #e0e0e0;
  color: #333;
}

.btn-secondary:hover:not(:disabled) {
  background-color: #d0d0d0;
}

.btn-danger {
  background-color: #ef4444;
  color: #fff;
}

.btn-danger:hover:not(:disabled) {
  background-color: #dc2626;
}

.btn-success {
  background-color: #10b981;
  color: #fff;
}

.btn-success:hover:not(:disabled) {
  background-color: #059669;
}

.btn-large {
  padding: 1rem 2rem;
  font-size: 1.125rem;
}

.btn-full {
  width: 100%;
}

.btn-outline {
  background-color: transparent;
  border: 2px solid currentColor;
}

/* Forms */
.form-group {
  margin-bottom: 1rem;
}

.form-label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: #333;
}

.form-input,
.form-select,
.form-textarea {
  width: 100%;
  padding: 0.75rem;
  border: 1px solid #d0d0d0;
  border-radius: 8px;
  font-size: 1rem;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.form-input:focus,
.form-select:focus,
.form-textarea:focus {
  outline: none;
  border-color: #0066cc;
  box-shadow: 0 0 0 3px rgba(0, 102, 204, 0.1);
}

.form-input:disabled,
.form-select:disabled,
.form-textarea:disabled {
  background-color: #f5f5f5;
  cursor: not-allowed;
}

.form-textarea {
  min-height: 100px;
  resize: vertical;
}

.form-error {
  color: #ef4444;
  font-size: 0.875rem;
  margin-top: 0.25rem;
}

.form-hint {
  color: #666;
  font-size: 0.875rem;
  margin-top: 0.25rem;
}

/* Radio & Checkbox */
.radio-group,
.checkbox-group {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
}

.radio-label,
.checkbox-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;
}

.radio-label input,
.checkbox-label input {
  width: 1.125rem;
  height: 1.125rem;
}

/* Cards */
.card {
  background-color: #fff;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.card-header {
  padding: 1rem;
  border-bottom: 1px solid #e0e0e0;
  font-weight: 600;
}

.card-body {
  padding: 1rem;
}

/* Clock Page */
.clock-container {
  text-align: center;
  padding: 1rem 0;
}

.clock-date {
  font-size: 1.25rem;
  color: #666;
  margin-bottom: 0.5rem;
}

.clock-time {
  font-size: 3rem;
  font-weight: 700;
  margin-bottom: 2rem;
  font-variant-numeric: tabular-nums;
}

.clock-buttons {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  max-width: 280px;
  margin: 0 auto 1.5rem;
}

.clock-btn {
  padding: 1.25rem;
  font-size: 1.25rem;
  border-radius: 12px;
}

.clock-status {
  padding: 1rem;
  background-color: #f0f0f0;
  border-radius: 8px;
  margin-bottom: 1.5rem;
}

.clock-status-label {
  font-size: 0.875rem;
  color: #666;
  margin-bottom: 0.25rem;
}

.clock-status-value {
  font-size: 1.125rem;
  font-weight: 600;
}

/* Accordion */
.accordion {
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  overflow: hidden;
  max-width: 280px;
  margin: 0 auto 1.5rem;
}

.accordion-header {
  padding: 0.75rem 1rem;
  background-color: #f5f5f5;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.accordion-header::after {
  content: '>';
  transform: rotate(90deg);
  transition: transform 0.2s;
}

.accordion.open .accordion-header::after {
  transform: rotate(-90deg);
}

.accordion-content {
  display: none;
  padding: 1rem;
}

.accordion.open .accordion-content {
  display: block;
}

/* Today Record */
.today-record {
  background-color: #fff;
  border-radius: 8px;
  padding: 1rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.today-record-title {
  font-size: 0.875rem;
  color: #666;
  margin-bottom: 0.5rem;
}

.today-record-item {
  display: flex;
  justify-content: space-between;
  padding: 0.25rem 0;
}

/* Attendance List */
.attendance-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.attendance-card {
  background-color: #fff;
  border-radius: 8px;
  padding: 1rem;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  cursor: pointer;
  transition: box-shadow 0.2s;
  text-decoration: none;
  color: inherit;
  display: block;
}

.attendance-card:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
  text-decoration: none;
}

.attendance-card.future {
  opacity: 0.5;
  cursor: default;
}

.attendance-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.5rem;
}

.attendance-card-date {
  font-weight: 600;
}

.attendance-card-badge {
  font-size: 0.75rem;
  padding: 0.25rem 0.5rem;
  border-radius: 4px;
  background-color: #e0e0e0;
}

.attendance-card-badge.modified {
  background-color: #fef3c7;
  color: #92400e;
}

.attendance-card-badge.alert {
  background-color: #fee2e2;
  color: #991b1b;
}

.attendance-card-body {
  font-size: 0.875rem;
  color: #666;
}

.attendance-card-time {
  font-size: 1rem;
  color: #333;
  margin-bottom: 0.25rem;
}

/* Month Navigation */
.month-nav {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  margin-bottom: 1rem;
}

.month-nav-btn {
  background: none;
  border: none;
  font-size: 1.5rem;
  color: #0066cc;
  padding: 0.5rem;
}

.month-nav-btn:disabled {
  color: #ccc;
  cursor: not-allowed;
}

.month-nav-current {
  font-size: 1.125rem;
  font-weight: 600;
  min-width: 120px;
  text-align: center;
}

/* Paid Leave */
.paid-leave-info {
  background-color: #e0f2fe;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  margin-bottom: 1rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.paid-leave-label {
  font-size: 0.875rem;
  color: #0369a1;
}

.paid-leave-value {
  font-weight: 600;
  color: #0369a1;
}

/* Detail Page */
.detail-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.detail-back {
  font-size: 1.5rem;
  color: #666;
  text-decoration: none;
}

.detail-date {
  font-size: 1.125rem;
  font-weight: 600;
}

.detail-section {
  margin-bottom: 1.5rem;
}

.detail-section-title {
  font-size: 0.875rem;
  color: #666;
  margin-bottom: 0.5rem;
}

.detail-summary {
  background-color: #f5f5f5;
  padding: 1rem;
  border-radius: 8px;
  margin-bottom: 1.5rem;
}

.detail-summary-row {
  display: flex;
  justify-content: space-between;
  padding: 0.25rem 0;
}

/* Break List */
.break-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.break-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.break-item input[type="time"] {
  flex: 1;
}

.break-remove {
  background: none;
  border: none;
  color: #ef4444;
  font-size: 1.25rem;
  padding: 0.25rem;
}

.break-add {
  color: #0066cc;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.875rem;
}

/* Modification History */
.modification-list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.modification-item {
  padding: 0.75rem;
  background-color: #f9fafb;
  border-radius: 8px;
  font-size: 0.875rem;
}

.modification-item-header {
  color: #666;
  margin-bottom: 0.25rem;
}

.modification-item-change {
  margin-bottom: 0.25rem;
}

.modification-item-reason {
  color: #666;
}

/* Admin Dashboard */
.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.5rem;
}

.dashboard-stat {
  display: flex;
  gap: 1rem;
  padding: 1rem;
  background-color: #f9fafb;
  border-radius: 8px;
}

.dashboard-stat-value {
  font-size: 2rem;
  font-weight: 700;
  line-height: 1;
}

.dashboard-stat-label {
  font-size: 0.875rem;
  color: #666;
}

.dashboard-stat.success .dashboard-stat-value {
  color: #10b981;
}

.dashboard-stat.warning .dashboard-stat-value {
  color: #f59e0b;
}

.dashboard-stat.info .dashboard-stat-value {
  color: #0066cc;
}

/* Collapsible List */
.collapsible {
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  margin-bottom: 0.5rem;
}

.collapsible-header {
  padding: 0.75rem 1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 500;
}

.collapsible-header::before {
  content: '>';
  margin-right: 0.5rem;
  transition: transform 0.2s;
}

.collapsible.open .collapsible-header::before {
  transform: rotate(90deg);
}

.collapsible-content {
  display: none;
  padding: 0 1rem 1rem;
}

.collapsible.open .collapsible-content {
  display: block;
}

/* Alert List */
.alert-list {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.alert-item {
  padding: 0.75rem;
  background-color: #fef2f2;
  border-left: 4px solid #ef4444;
  border-radius: 0 4px 4px 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.alert-item-info {
  flex: 1;
}

.alert-item-user {
  font-weight: 500;
}

.alert-item-detail {
  font-size: 0.875rem;
  color: #666;
}

/* User List Table */
.user-table {
  width: 100%;
  border-collapse: collapse;
}

.user-table th,
.user-table td {
  padding: 0.75rem;
  text-align: left;
  border-bottom: 1px solid #e0e0e0;
}

.user-table th {
  background-color: #f9fafb;
  font-weight: 600;
  font-size: 0.875rem;
}

.user-table tr:hover td {
  background-color: #f5f5f5;
}

.user-table-actions {
  display: flex;
  gap: 0.5rem;
}

.user-table-actions button {
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
}

/* Search */
.search-box {
  margin-bottom: 1rem;
}

/* Date Picker */
.date-picker {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

/* Attendance Table (Admin) */
.attendance-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.attendance-table th,
.attendance-table td {
  padding: 0.5rem;
  text-align: left;
  border-bottom: 1px solid #e0e0e0;
}

.attendance-table th {
  background-color: #f9fafb;
  font-weight: 600;
  position: sticky;
  top: 0;
}

.attendance-table tr:hover td {
  background-color: #f5f5f5;
}

.attendance-table tr.alert td {
  background-color: #fef2f2;
}

.status-badge {
  display: inline-block;
  padding: 0.125rem 0.5rem;
  border-radius: 4px;
  font-size: 0.75rem;
}

.status-badge.normal {
  background-color: #d1fae5;
  color: #065f46;
}

.status-badge.waiting {
  background-color: #fef3c7;
  color: #92400e;
}

.status-badge.leave {
  background-color: #e0f2fe;
  color: #0369a1;
}

.status-badge.alert {
  background-color: #fee2e2;
  color: #991b1b;
}

/* Export Page */
.export-container {
  max-width: 400px;
  margin: 2rem auto;
}

/* Copy Button */
.copy-container {
  position: relative;
}

.copy-btn {
  position: absolute;
  right: 0.5rem;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  font-size: 1.25rem;
  cursor: pointer;
  padding: 0.25rem;
}

.password-display {
  padding: 0.75rem;
  padding-right: 2.5rem;
  background-color: #f5f5f5;
  border-radius: 8px;
  font-family: monospace;
  font-size: 1rem;
}

/* Login Page */
.login-container {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.login-box {
  background-color: #fff;
  border-radius: 8px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
  padding: 2rem;
  width: 100%;
  max-width: 400px;
}

.login-title {
  text-align: center;
  font-size: 1.5rem;
  margin-bottom: 1.5rem;
}

.login-error {
  background-color: #fee2e2;
  color: #991b1b;
  padding: 0.75rem;
  border-radius: 8px;
  margin-bottom: 1rem;
  text-align: center;
}

/* Utilities */
.text-center {
  text-align: center;
}

.text-muted {
  color: #666;
}

.text-small {
  font-size: 0.875rem;
}

.mt-1 { margin-top: 0.5rem; }
.mt-2 { margin-top: 1rem; }
.mt-3 { margin-top: 1.5rem; }
.mb-1 { margin-bottom: 0.5rem; }
.mb-2 { margin-bottom: 1rem; }
.mb-3 { margin-bottom: 1.5rem; }

.flex {
  display: flex;
}

.flex-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.gap-1 { gap: 0.5rem; }
.gap-2 { gap: 1rem; }

/* Responsive */
@media (min-width: 768px) {
  .main-content {
    padding: 1.5rem;
  }

  .admin-content {
    padding: 2rem;
  }
}
`
