import React from 'react';
import { Container, Typography, Box } from '@mui/material';

const TutorSearchPage = () => {
  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Find Your Perfect Tutor
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Search functionality coming soon...
        </Typography>
      </Box>
    </Container>
  );
};

export default TutorSearchPage;

