import api from '../api.js';
import { setUser } from '../model.js';
import AuthView from '../views/AuthView.js';
import { siteUrl } from '../site.js';

const forms = [document.querySelector('#login-form'), document.querySelector('#register-form')].filter(Boolean);
for (const form of forms) {
  const view = new AuthView(form);
  view.addHandlerSubmit(async (event) => {
    event.preventDefault();
    const register = form.id === 'register-form';
    const password = form.elements.password.value;
    const passwordPattern = /^(?=.{8,72}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s])\S+$/;
    form.elements.password.setCustomValidity(register && !passwordPattern.test(password)
      ? 'Use 8–72 characters with uppercase, lowercase, a number, a symbol, and no spaces.' : '');
    if (register) {
      const confirm = form.elements.password_confirm;
      confirm.setCustomValidity(confirm.value === password ? '' : 'Passwords must match.');
    }
    if (!form.checkValidity()) {
      form.classList.add('was-validated');
      form.querySelector(':invalid')?.focus();
      return;
    }
    try {
      const values = Object.fromEntries(new FormData(form));
      const result = await api.post(`/auth/${register ? 'register' : 'login'}`, values);
      setUser(result.user);
      view.renderSuccess(register ? 'Your account is ready.' : 'Signed in successfully.');
      location.assign(siteUrl(''));
    } catch (error) {
      view.renderError(error.message);
      const fieldName = Object.keys(error.fields || {})[0];
      if (fieldName && form.elements.namedItem(fieldName)) {
        const input = form.elements.namedItem(fieldName);
        input.setCustomValidity(error.fields[fieldName][0]);
        form.classList.add('was-validated');
        input.focus();
      }
    }
  });
}
