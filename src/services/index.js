import api from './api'

export const authService = {
  login: (credentials) => api.post('/accounts/login/', credentials),
  logout: (refresh) => api.post('/accounts/logout/', { refresh }),
  getProfile: () => api.get('/accounts/profile/'),
  getUsers: () => api.get('/accounts/users/'),
  createUser: (data) => api.post('/accounts/users/', data),
  updateUser: (id, data) => api.put(`/accounts/users/${id}/`, data),
  deleteUser: (id) => api.delete(`/accounts/users/${id}/`),
  getSettings: () => api.get('/accounts/settings/'),
  updateSettings: (data) => api.put('/accounts/settings/', data),
  getAuditLogs: () => api.get('/accounts/audit-logs/'),
}

export const inventoryService = {
  getProducts: (params) => api.get('/inventory/products/', { params }),
  createProduct: (data) => api.post('/inventory/products/', data),
  updateProduct: (id, data) => api.put(`/inventory/products/${id}/`, data),
  deleteProduct: (id) => api.delete(`/inventory/products/${id}/`),
  getCategories: (params) => api.get('/inventory/categories/', { params }),
  createCategory: (data) => api.post('/inventory/categories/', data),
  updateCategory: (id, data) => api.put(`/inventory/categories/${id}/`, data),
  deleteCategory: (id) => api.delete(`/inventory/categories/${id}/`),
}

export const salesService = {
  getSales: (params) => api.get('/sales/', { params }),
  getSale: (id) => api.get(`/sales/${id}/`),
  createSale: (data) => api.post('/sales/', data),
  getCustomers: (params) => api.get('/sales/customers/', { params }),
  createCustomer: (data) => api.post('/sales/customers/', data),
  updateCustomer: (id, data) => api.put(`/sales/customers/${id}/`, data),
  getCustomerSales: (id) => api.get(`/sales/customers/${id}/sales/`),
}

export const paymentService = {
  getPayments: (params) => api.get('/payments/', { params }),
  initiateStkPush: (data) => api.post('/payments/stk-push/', data),
  queryStatus: (id) => api.post(`/payments/${id}/query-status/`),
}

export const reportService = {
  getDashboard: () => api.get('/reports/dashboard/'),
  getSalesChart: () => api.get('/reports/sales-chart/'),
  getSalesReport: (params) => api.get('/reports/sales/', { params }),
  getInventoryReport: () => api.get('/reports/inventory/'),
  exportSalesCsv: (params) => api.get('/reports/export/csv/', { params, responseType: 'blob' }),
}
