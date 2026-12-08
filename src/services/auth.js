import api from './api'

export const login = (username, password) =>
  api.post('/accounts/login/', { username, password })
