// API Service using Axios for CSDL Student Loan System
class ApiService {
    constructor() {
        this.baseURL = '../../api';
        this.redirectOn401 = true; // Redirect on 401 to enforce session
        
        // Check if axios is available globally, otherwise use fetch
        if (typeof axios !== 'undefined') {
            this.axios = axios.create({
                baseURL: this.baseURL,
                timeout: 10000,
                headers: {
                    'Content-Type': 'application/json',
                },
                withCredentials: true
            });
            this.useAxios = true;
        } else {
            this.useAxios = false;
            console.warn('Axios not available, falling back to fetch API');
        }

        // Set up interceptors only if using axios
        if (this.useAxios) {
            // Request interceptor
            this.axios.interceptors.request.use(
                (config) => {
                    // Add loading indicator if needed
                    console.log('API Request:', config.method?.toUpperCase(), config.url);
                    return config;
                },
                (error) => {
                    console.error('Request Error:', error);
                    return Promise.reject(error);
                }
            );

            // Response interceptor
            this.axios.interceptors.response.use(
                (response) => {
                    console.log('API Response:', response.status, response.config.url);
                    return response;
                },
                (error) => {
                    console.error('Response Error:', error.response?.status, error.response?.data);
                    this.handleAxiosError(error);
                    return Promise.reject(error);
                }
            );
        }
    }

    // GET request
    async get(url, config = {}) {
        try {
            if (this.useAxios) {
                const response = await this.axios.get(url, config);
                return response.data;
            } else {
                return await this.fetchRequest('GET', url, null, config);
            }
        } catch (error) {
            this.handleError(error);
            throw error;
        }
    }

    // POST request
    async post(url, data = {}, config = {}) {
        try {
            if (this.useAxios) {
                // Check if data is FormData (for file uploads)
                if (data instanceof FormData) {
                    // Remove Content-Type header for FormData to let browser set it automatically
                    const formDataConfig = {
                        ...config,
                        headers: {
                            ...config.headers,
                            'Content-Type': undefined // Let browser set this for FormData
                        }
                    };
                    const response = await this.axios.post(url, data, formDataConfig);
                    return response.data;
                } else {
                    const response = await this.axios.post(url, data, config);
                    return response.data;
                }
            } else {
                return await this.fetchRequest('POST', url, data, config);
            }
        } catch (error) {
            this.handleError(error);
            throw error;
        }
    }

    // PUT request
    async put(url, data = {}, config = {}) {
        try {
            if (this.useAxios) {
                const response = await this.axios.put(url, data, config);
                return response.data;
            } else {
                return await this.fetchRequest('PUT', url, data, config);
            }
        } catch (error) {
            this.handleError(error);
            throw error;
        }
    }

    // DELETE request
    async delete(url, config = {}) {
        try {
            if (this.useAxios) {
                const response = await this.axios.delete(url, config);
                return response.data;
            } else {
                return await this.fetchRequest('DELETE', url, null, config);
            }
        } catch (error) {
            this.handleError(error);
            throw error;
        }
    }

    // PATCH request
    async patch(url, data = {}, config = {}) {
        try {
            if (this.useAxios) {
                const response = await this.axios.patch(url, data, config);
                return response.data;
            } else {
                return await this.fetchRequest('PATCH', url, data, config);
            }
        } catch (error) {
            this.handleError(error);
            throw error;
        }
    }

    // Fetch implementation for fallback
    async fetchRequest(method, url, data = null, config = {}) {
        const fullUrl = `${this.baseURL}/${url}`;
        const options = {
            method: method,
            credentials: 'include', // equivalent to withCredentials: true
            headers: {
                'Content-Type': 'application/json',
                ...config.headers
            }
        };

        // Add auth token if available
        if (this.authToken) {
            options.headers['Authorization'] = `Bearer ${this.authToken}`;
        }

        // Add body for methods that support it
        if (data && ['POST', 'PUT', 'PATCH'].includes(method)) {
            if (data instanceof FormData) {
                // Don't set Content-Type for FormData, let browser set it
                delete options.headers['Content-Type'];
                options.body = data;
            } else {
                options.body = JSON.stringify(data);
            }
        }

        console.log('Fetch Request:', method, fullUrl);
        
        try {
            const response = await fetch(fullUrl, options);
            console.log('Fetch Response:', response.status, fullUrl);
            
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                const error = new Error(`HTTP ${response.status}`);
                error.response = {
                    status: response.status,
                    data: errorData
                };
                this.handleFetchError(error);
                throw error;
            }
            
            const responseData = await response.json();
            return responseData;
        } catch (error) {
            if (!error.response) {
                // Network or other error
                error.request = true;
            }
            throw error;
        }
    }

    // Handle axios-specific errors
    handleAxiosError(error) {
        // Handle specific error cases
        if (error.response?.status === 401) {
            // Unauthorized - optionally redirect to login
            if (this.redirectOn401) {
                window.location.href = '../auth/login.html';
            }
        } else if (error.response?.status === 403) {
            // Forbidden
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'error',
                    title: 'Access Denied',
                    text: 'You do not have permission to perform this action.'
                });
            }
        } else if (error.response?.status === 500) {
            // Server error
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'error',
                    title: 'Server Error',
                    text: 'Something went wrong on our end. Please try again later.'
                });
            }
        }
    }

    // Handle fetch-specific errors
    handleFetchError(error) {
        if (error.response?.status === 401) {
            // Unauthorized - optionally redirect to login
            if (this.redirectOn401) {
                window.location.href = '../auth/login.html';
            }
        } else if (error.response?.status === 403) {
            // Forbidden
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'error',
                    title: 'Access Denied',
                    text: 'You do not have permission to perform this action.'
                });
            }
        } else if (error.response?.status === 500) {
            // Server error
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    icon: 'error',
                    title: 'Server Error',
                    text: 'Something went wrong on our end. Please try again later.'
                });
            }
        }
    }

    // Handle errors
    handleError(error) {
        if (error.response) {
            // Server responded with error status
            const { status, data } = error.response;
            console.error(`HTTP ${status}:`, data);
            
            // Show user-friendly error messages
            if (status === 400) {
                console.error('Bad Request - Check your data and try again');
            } else if (status === 401) {
                console.error('Unauthorized - Please login again');
            } else if (status === 404) {
                console.error('Not Found - The requested resource was not found');
            } else if (status === 500) {
                console.error('Server Error - Please try again later');
            }
        } else if (error.request) {
            // Request made but no response
            console.error('No response received:', error.request);
            console.error('Network error - Please check your connection');
        } else {
            // Something else happened
            console.error('Request setup error:', error.message);
        }
        
        return error;
    }

    // Set auth token
    setAuthToken(token) {
        if (this.useAxios) {
            if (token) {
                this.axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
            } else {
                delete this.axios.defaults.headers.common['Authorization'];
            }
        }
        // For fetch, we'll need to store the token and add it to headers in fetchRequest
        this.authToken = token;
    }

    // Clear auth token
    clearAuthToken() {
        if (this.useAxios) {
            delete this.axios.defaults.headers.common['Authorization'];
        }
        this.authToken = null;
    }

    // Update base URL
    setBaseURL(url) {
        this.baseURL = url;
        if (this.useAxios) {
            this.axios.defaults.baseURL = url;
        }
    }

    // Control whether 401s trigger an automatic redirect
    setRedirectOn401(shouldRedirect) {
        this.redirectOn401 = !!shouldRedirect;
    }
}

// Create singleton instance
const apiService = new ApiService();

export default apiService;
