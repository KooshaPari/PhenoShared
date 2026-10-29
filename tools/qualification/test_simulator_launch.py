import unittest
from simulator_launch import supported_iphone


class SimulatorSelectionTests(unittest.TestCase):
    def test_requires_explicit_runtime_support_and_iphone_identifier(self):
        phone = 'com.apple.CoreSimulator.SimDeviceType.iPhone-17'
        pod = 'com.apple.CoreSimulator.SimDeviceType.iPod-touch--7th-generation-'
        types = [{'identifier': phone}, {'identifier': pod, 'productFamily': 'iPhone'}]
        runtime = {'supportedDeviceTypes': types}
        self.assertEqual(supported_iphone(runtime, types), phone)
        with self.assertRaises(RuntimeError):
            supported_iphone({'supportedDeviceTypes': [types[1]]}, types)
        with self.assertRaises(RuntimeError):
            supported_iphone({}, types)


if __name__ == '__main__':
    unittest.main()
