import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Box, Button, Card, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { toast } from 'react-toastify';
import PageContainer from 'src/components/container/PageContainer';
import { useRegisterRecruiterMutation } from 'src/slices/usersApiSlice';

export default function RecruiterRegister() {
  const navigate = useNavigate();
  const [register, { isLoading }] = useRegisterRecruiterMutation();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const change = (e) => setForm((v) => ({ ...v, [e.target.name]: e.target.value }));
  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Full name is required'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) { toast.error('Enter a valid work email'); return; }
    if (form.password.length < 8) { toast.error('Password must be at least 8 characters'); return; }
    try { await register({ name: form.name.trim(), email: form.email.trim().toLowerCase(), password: form.password }).unwrap(); toast.success('Recruiter account created. You can now log in.'); navigate('/auth/login'); }
    catch (err) { toast.error(err?.data?.message || err?.error || err?.message || 'Registration failed'); }
  };
  return <PageContainer title="Recruiter Registration" description="Create a recruiter account">
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}><Card sx={{ p: 4, width: '100%', maxWidth: 520 }}>
      <Typography variant="h4" mb={1}>Recruiter registration</Typography><Typography color="textSecondary" mb={3}>Create your recruiter account to manage your recruitment workspace.</Typography>
      <Box component="form" onSubmit={submit}><Stack spacing={2}>
        <TextField required name="name" label="Full name" value={form.name} onChange={change}/>
        <TextField required type="email" name="email" label="Work email" value={form.email} onChange={change} autoComplete="email" />
        <TextField required type="password" name="password" label="Password (8+ characters)" value={form.password} onChange={change} inputProps={{ minLength: 8 }} autoComplete="new-password" />
        <Button type="submit" variant="contained" disabled={isLoading}>{isLoading ? 'Creating account…' : 'Create recruiter account'}</Button>
        <Button component={Link} to="/auth/login">Back to login</Button>
      </Stack></Box>
    </Card></Box>
  </PageContainer>;
}
