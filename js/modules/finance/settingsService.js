import apiService from '../../services/apiService.js';

class FinanceSettingsService {
    async getCurrentUser() {
        try { return await apiService.get('auth/check-session.php'); } catch (e) { return null; }
    }

    async updateEmployeeContact(employeeId, email, contactNumber) {
        const payload = {
            employee_id: employeeId,
            email,
            contact_number: contactNumber
        };
        return await apiService.post('csdl/employees.php?action=update_contact', payload);
    }

    async changeEmployeePassword(employeeId, newPassword) {
        return await apiService.post('csdl/employees.php?action=change_password', {
            employee_id: employeeId,
            password: newPassword
        });
    }
}

export default FinanceSettingsService;


