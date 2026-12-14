import api from './api';

const unwrap = (promise) => promise.then((r) => r.data);

export const authApi = {
  csrf: () => unwrap(api.get('/auth/csrf/')),
  publicHospitals: () => unwrap(api.get('/auth/public-hospitals/')),
  login: (payload) => unwrap(api.post('/auth/login/', payload)),
  logout: () => unwrap(api.post('/auth/logout/')),
  me: () => unwrap(api.get('/auth/me/')),
  switchHospital: (hospital_id) => unwrap(api.post('/auth/switch-hospital/', { hospital_id })),
  registerPatient: (payload) => unwrap(api.post('/auth/register/', payload)),
  sendOtp: (payload) => unwrap(api.post('/auth/otp/send/', payload)),
  resendOtp: (payload) => unwrap(api.post('/auth/resend-otp/', payload)),
  verifyOtp: (payload) => unwrap(api.post('/auth/verify-otp/', payload)),
  forgotPassword: (email) => unwrap(api.post('/auth/forgot-password/', { email })),
  resetPassword: (payload) => unwrap(api.post('/auth/reset-password/', payload)),
  validateInvitation: (token) => unwrap(api.get('/auth/invitations/validate/', { params: { token } })),
  acceptInvitation: (payload) => unwrap(api.post('/auth/invitations/accept/', payload)),
  sessions: () => unwrap(api.get('/auth/sessions/')),
};

export const hospitalApi = {
  list: (params) => unwrap(api.get('/hospitals/', { params })),
  register: (payload) => unwrap(api.post('/hospitals/', payload)),
  updateStatus: (id, status) => unwrap(api.patch(`/hospitals/${id}/status/`, { status })),
  updateSubscription: (id, payload) => unwrap(api.patch(`/hospitals/${id}/subscription/`, payload)),
  current: () => unwrap(api.get('/hospitals/current/')),
  updateSettings: (payload) => unwrap(api.put('/hospitals/current/settings/', payload)),
  platformSettings: () => unwrap(api.get('/hospitals/platform/settings/')),
  savePlatformSetting: (payload) => unwrap(api.put('/hospitals/platform/settings/', payload)),
};

export const userApi = {
  list: (params) => unwrap(api.get('/users/', { params })),
  createStaff: (payload) => unwrap(api.post('/users/', payload)),
  updateStatus: (id, status) => unwrap(api.patch(`/users/${id}/status/`, { status })),
  invitations: (params) => unwrap(api.get('/users/invitations/', { params })),
  invite: (payload) => unwrap(api.post('/users/invitations/', payload)),
};

export const departmentApi = {
  list: (params) => unwrap(api.get('/departments/', { params })),
  create: (payload) => unwrap(api.post('/departments/', payload)),
  update: (id, payload) => unwrap(api.put(`/departments/${id}/`, payload)),
  remove: (id) => unwrap(api.delete(`/departments/${id}/`)),
};

export const doctorApi = {
  list: (params) => unwrap(api.get('/doctors/', { params })),
  detail: (id) => unwrap(api.get(`/doctors/${id}/`)),
  update: (id, payload) => unwrap(api.put(`/doctors/${id}/`, payload)),
  schedules: (id) => unwrap(api.get(`/doctors/${id}/schedules/`)),
  addSchedule: (id, payload) => unwrap(api.post(`/doctors/${id}/schedules/`, payload)),
};

export const patientApi = {
  list: (params) => unwrap(api.get('/patients/', { params })),
  create: (payload) => unwrap(api.post('/patients/', payload)),
  detail: (id) => unwrap(api.get(`/patients/${id}/`)),
  update: (id, payload) => unwrap(api.put(`/patients/${id}/`, payload)),
  me: () => unwrap(api.get('/patients/me/')),
  updateMe: (payload) => unwrap(api.put('/patients/me/', payload)),
  linkHospital: (hospital_id) => unwrap(api.post('/patients/me/link-hospital/', { hospital_id })),
  shareConsent: (id, target_hospital_id) => unwrap(api.post(`/patients/${id}/share-consent/`, { target_hospital_id })),
};

export const appointmentApi = {
  list: (params) => unwrap(api.get('/appointments/', { params })),
  book: (payload) => unwrap(api.post('/appointments/', payload)),
  availability: (params) => unwrap(api.get('/appointments/availability/', { params })),
  updateStatus: (id, payload) => unwrap(api.patch(`/appointments/${id}/status/`, payload)),
  reschedule: (id, payload) => unwrap(api.patch(`/appointments/${id}/reschedule/`, payload)),
  getConsultation: (id) => unwrap(api.get(`/appointments/${id}/consultation/`)),
  saveConsultation: (id, payload) => unwrap(api.post(`/appointments/${id}/consultation/`, payload)),
};

export const bedApi = {
  list: (params) => unwrap(api.get('/beds/', { params })),
  create: (payload) => unwrap(api.post('/beds/', payload)),
  updateStatus: (id, status) => unwrap(api.patch(`/beds/${id}/status/`, { status })),
  admissions: (params) => unwrap(api.get('/admissions/', { params })),
  admit: (payload) => unwrap(api.post('/admissions/', payload)),
  discharge: (id, discharge_summary) => unwrap(api.post(`/admissions/${id}/discharge/`, { discharge_summary })),
};

export const labApi = {
  listTests: (params) => unwrap(api.get('/laboratory/tests/', { params })),
  orderTest: (payload) => unwrap(api.post('/laboratory/tests/', payload)),
  updateSampleStatus: (id, sample_status) => unwrap(api.patch(`/laboratory/tests/${id}/sample-status/`, { sample_status })),
  submitReport: (id, payload) => unwrap(api.post(`/laboratory/tests/${id}/report/`, payload)),
};

export const pharmacyApi = {
  listMedicines: (params) => unwrap(api.get('/pharmacy/medicines/', { params })),
  createMedicine: (payload) => unwrap(api.post('/pharmacy/medicines/', payload)),
  updateMedicine: (id, payload) => unwrap(api.put(`/pharmacy/medicines/${id}/`, payload)),
  dispensingRecords: (params) => unwrap(api.get('/pharmacy/dispensing-records/', { params })),
  listPrescriptions: (params) => unwrap(api.get('/prescriptions/', { params })),
  createPrescription: (payload) => unwrap(api.post('/prescriptions/', payload)),
  dispense: (id, items) => unwrap(api.post(`/prescriptions/${id}/dispense/`, { items })),
};

export const billingApi = {
  listInvoices: (params) => unwrap(api.get('/billing/invoices/', { params })),
  createInvoice: (payload) => unwrap(api.post('/billing/invoices/', payload)),
  listPayments: (params) => unwrap(api.get('/payments/', { params })),
  recordPayment: (payload) => unwrap(api.post('/payments/', payload)),
};

export const opsApi = {
  notifications: (params) => unwrap(api.get('/notifications/', { params })),
  markRead: (id) => unwrap(api.patch(`/notifications/${id}/read/`)),
  markAllRead: () => unwrap(api.patch('/notifications/read-all/')),
  platformAnalytics: () => unwrap(api.get('/analytics/platform/')),
  hospitalAnalytics: () => unwrap(api.get('/analytics/hospital/')),
  auditLogs: (params) => unwrap(api.get('/audit-logs/', { params })),
  documents: (params) => unwrap(api.get('/documents/', { params })),
  downloadUrl: (id) => unwrap(api.get(`/documents/${id}/download-url/`)),
  uploadDocument: (formData) =>
    unwrap(
      api.post('/documents/upload/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    ),
};
