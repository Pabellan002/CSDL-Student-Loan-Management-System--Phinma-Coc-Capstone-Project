// Employees Service for CSDL Student Loan System
import apiService from '../../services/apiService.js';

// List all employees
export async function listEmployeesApi() {
    try {
        const response = await apiService.get('csdl/employees.php?action=list');
        return response;
    } catch (error) {
        console.error('Error fetching employees:', error);
        throw error;
    }
}

// Get employees statistics
export async function employeesStatsApi() {
    try {
        const response = await apiService.get('csdl/employees.php?action=stats');
        return response;
    } catch (error) {
        console.error('Error fetching employee stats:', error);
        throw error;
    }
}

// Get employees metadata (roles, genders, etc.)
export async function employeesMetaApi() {
    try {
        const response = await apiService.get('csdl/employees.php?action=meta');
        return response;
    } catch (error) {
        console.error('Error fetching employee meta:', error);
        throw error;
    }
}

// Create new employee
export async function createEmployeeApi(employeeData) {
    try {
        const response = await apiService.post('csdl/employees.php?action=create', employeeData);
        return response;
    } catch (error) {
        console.error('Error creating employee:', error);
        throw error;
    }
}

// Update employee
export async function updateEmployeeApi(employeeData) {
    try {
        const response = await apiService.post('csdl/employees.php?action=update', employeeData);
        return response;
    } catch (error) {
        console.error('Error updating employee:', error);
        throw error;
    }
}

// Delete employee
export async function deleteEmployeeApi(employeeId) {
    try {
        const response = await apiService.post('csdl/employees.php?action=delete', { employee_id: employeeId });
        return response;
    } catch (error) {
        console.error('Error deleting employee:', error);
        throw error;
    }
}

// Export employees
export async function exportEmployees(format = 'csv') {
    try {
        const response = await apiService.get(`csdl/employees.php?action=export&format=${format}`);
        return response;
    } catch (error) {
        console.error('Error exporting employees:', error);
        throw error;
    }
}

// Change employee password
export async function changeEmployeePasswordApi(employeeId, newPassword) {
    try {
        const response = await apiService.post('csdl/employees.php?action=change_password', {
            employee_id: employeeId,
            password: newPassword
        });
        return response;
    } catch (error) {
        console.error('Error changing employee password:', error);
        throw error;
    }
}

// Set employee status
export async function setEmployeeStatusApi(employeeId, status) {
    try {
        const response = await apiService.post('csdl/employees.php?action=set_status', {
            employee_id: employeeId,
            status: status
        });
        return response;
    } catch (error) {
        console.error('Error setting employee status:', error);
        throw error;
    }
}