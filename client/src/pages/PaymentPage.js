import React from 'react';
import { useParams } from 'react-router-dom';
import { Container, Typography, Box } from '@mui/material';

const PaymentPage = () => {
  const { bookingId } = useParams();

  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Payment
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Booking ID: {bookingId}
        </Typography>
      </Box>
    </Container>
  );
};

export default PaymentPage;

