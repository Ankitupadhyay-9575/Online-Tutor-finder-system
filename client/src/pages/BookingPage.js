import React from 'react';
import { useParams } from 'react-router-dom';
import { Container, Typography, Box } from '@mui/material';

const BookingPage = () => {
  const { id } = useParams();

  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Book Session
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Booking ID: {id}
        </Typography>
      </Box>
    </Container>
  );
};

export default BookingPage;

