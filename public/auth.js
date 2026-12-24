const form = document.querySelector('#auth-form');
const errorBox = document.querySelector('#auth-error');
const button = form.querySelector('button');

const showError = (message) => {
  errorBox.textContent = message;
  errorBox.hidden = !message;
};

if (new URLSearchParams(location.search).has('required')) showError('Please log in to continue');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const { confirm, ...body } = Object.fromEntries(new FormData(form));
  if (confirm !== undefined && confirm !== body.password) return showError('Passwords do not match');

  showError('');
  button.disabled = true;
  try {
    const res = await fetch(`/api/auth/${form.dataset.action}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message);
    location.href = '/';
  } catch (err) {
    showError(err.message || 'Something went wrong');
    button.disabled = false;
  }
});
