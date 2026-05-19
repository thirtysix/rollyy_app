import random

# Mascot fleet — names that read friendly + electric-themed.
ROBOT_NAMES = [
    "Bolt",
    "Sparky",
    "Volt",
    "Buzz",
    "Watt",
    "Zap",
    "Jolt",
    "Amp",
    "Wally",
    "Edison",
    "Tesla",
    "Faraday",
]


def pick_robot_name() -> str:
    return random.choice(ROBOT_NAMES)
