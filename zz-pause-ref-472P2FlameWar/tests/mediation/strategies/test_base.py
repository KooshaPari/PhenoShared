"""Tests for base mediation strategy."""
import pytest
from src.mediation.strategies.base import Strategy


def test_strategy_interface():
    """Test that Strategy requires implementation of abstract methods."""
    class TestStrategy(Strategy):
        pass
    
    strategy = TestStrategy()
    
    with pytest.raises(NotImplementedError):
        strategy.plan({"thread": "test"})
        
    with pytest.raises(NotImplementedError):
        strategy.run({"step": "test"})