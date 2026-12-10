import React from 'react';
import { Alert, Button, Card, CardContent, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { toast } from 'react-toastify';
export default function CredentialCenter({ candidates, credentials, operationLabel }) {
  const known = new Map(credentials.map((row) => [row.email.toLowerCase(), row]));
  const rows = candidates.filter((candidate) => candidate.isActive).map((candidate) => ({ ...candidate, ...(known.get(candidate.email.toLowerCase()) || {}), password: known.get(candidate.email.toLowerCase())?.password || '' }));
  const copyAll = async () => { if (rows.some((row) => !row.password)) return toast.error('Regenerate passwords before copying all login details'); await navigator.clipboard.writeText(rows.map((row) => `${row.name}\t${row.email}\t${row.password}`).join('\n')); toast.success('All login details copied'); };
  return <Card><CardContent><Typography variant="h5">Candidate Credentials</Typography><Typography color="text.secondary" mb={1}>{operationLabel || 'Passwords generated or reset during this session.'}</Typography><Alert severity="warning" sx={{ mb: 2 }}>Passwords remain only in memory and cannot be recovered after leaving this screen.</Alert><Button variant="contained" onClick={copyAll} sx={{ mb: 2 }}>Copy All Login Details</Button><Table size="small"><TableHead><TableRow><TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Password</TableCell></TableRow></TableHead><TableBody>{rows.map((row) => <TableRow key={row._id}><TableCell>{row.name}</TableCell><TableCell>{row.email}</TableCell><TableCell>{row.password || '—'}</TableCell></TableRow>)}</TableBody></Table></CardContent></Card>;
}
