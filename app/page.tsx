import { ArrowRight } from "lucide-react";
import ScrollytellingHero from "./components/ScrollytellingHero";
import Header from "./components/Header";
import CodeBlock from "./components/CodeBlock";
import ProtocolStats from "./components/ProtocolStats";

const SYNTHETIC_SPLITTER_CODE = `// SPDX-License-Identifier: AGPL-3.0
pragma solidity 0.8.33;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {IERC4626} from "@openzeppelin/contracts/interfaces/IERC4626.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

import {SyntheticToken} from "./SyntheticToken.sol";
import {AggregatorV3Interface} from "./interfaces/AggregatorV3Interface.sol";
import {ISyntheticSplitter} from "./interfaces/ISyntheticSplitter.sol";
import {OracleLib} from "./libraries/OracleLib.sol";

/// @title SyntheticSplitter
/// @notice Core protocol contract for minting/burning synthetic plDXY tokens.
/// @dev Accepts USDC collateral to mint equal amounts of plDXY-BEAR + plDXY-BULL tokens.
///      Maintains 10% liquidity buffer locally, 90% deployed to yield adapters.
///      Three lifecycle states: ACTIVE → PAUSED → SETTLED (liquidated).
contract SyntheticSplitter is ISyntheticSplitter, Ownable2Step, Pausable, ReentrancyGuard {

    using SafeERC20 for IERC20;

    // ==========================================
    // STATE
    // ==========================================

    // Assets
    SyntheticToken public immutable TOKEN_A; // Bear
    SyntheticToken public immutable TOKEN_B; // Bull
    IERC20 public immutable USDC;

    // Logic
    AggregatorV3Interface public immutable ORACLE;
    uint256 public immutable CAP;
    uint256 public immutable USDC_MULTIPLIER; // Cached math scaler
    uint256 public constant BUFFER_PERCENT = 10; // Keep 10% liquid in Splitter

    // The Bank
    IERC4626 public yieldAdapter;

    // Governance: Adapter Migration
    address public pendingAdapter;
    uint256 public adapterActivationTime;

    // Governance: Fee Receivers
    address public treasury;
    address public staking;

    struct FeeConfig {
        address treasuryAddr;
        address stakingAddr;
    }
    FeeConfig public pendingFees;
    uint256 public feesActivationTime;

    uint256 public constant ORACLE_TIMEOUT = 8 hours;
    uint256 public constant TIMELOCK_DELAY = 7 days;
    uint256 public lastUnpauseTime;

    uint256 public constant HARVEST_REWARD_BPS = 10;
    uint256 public constant MIN_SURPLUS_THRESHOLD = 50 * 1e6;

    // Liquidation State
    bool public isLiquidated;

    // Sequencer Feed
    AggregatorV3Interface public immutable SEQUENCER_UPTIME_FEED;
    uint256 public constant SEQUENCER_GRACE_PERIOD = 1 hours;

    // Events
    event Minted(address indexed user, uint256 amount);
    event Burned(address indexed user, uint256 amount);
    event AdapterProposed(address indexed newAdapter, uint256 activationTime);
    event AdapterMigrated(address indexed oldAdapter, address indexed newAdapter, uint256 transferredAmount);
    event LiquidationTriggered(uint256 price);
    event EmergencyRedeemed(address indexed user, uint256 amount);
    event YieldHarvested(uint256 totalSurplus, uint256 treasuryAmt, uint256 stakingAmt);
    event FeesProposed(address indexed treasury, address indexed staking, uint256 activationTime);
    event FeesUpdated(address indexed treasury, address indexed staking);
    event EmergencyEjected(uint256 amountRecovered);
    event AdapterWithdrawn(uint256 requested, uint256 withdrawn);
    event TokenRescued(address indexed token, address indexed to, uint256 amount);

    error Splitter__ZeroAddress();
    error Splitter__InvalidCap();
    error Splitter__ZeroAmount();
    error Splitter__ZeroRefund();
    error Splitter__AdapterNotSet();
    error Splitter__AdapterInsufficientLiquidity();
    error Splitter__LiquidationActive();
    error Splitter__NotLiquidated();
    error Splitter__TimelockActive();
    error Splitter__InvalidProposal();
    error Splitter__NoSurplus();
    error Splitter__GovernanceLocked();
    error Splitter__InsufficientHarvest();
    error Splitter__AdapterWithdrawFailed();
    error Splitter__Insolvent();
    error Splitter__NotPaused();
    error Splitter__CannotRescueCoreAsset();
    error Splitter__MigrationLostFunds();

    // Structs for Views
    struct SystemStatus {
        uint256 currentPrice;
        uint256 capPrice;
        bool liquidated;
        bool isPaused;
        uint256 totalAssets; // Local + Adapter
        uint256 totalLiabilities; // Bear Supply * CAP
        uint256 collateralRatio; // Basis points
        uint256 adapterAssets; // USDC value held in yield adapter
    }

    /// @notice Deploys the SyntheticSplitter and creates plDXY-BEAR and plDXY-BULL tokens.
    /// @param _oracle Chainlink-compatible price feed for plDXY basket.
    /// @param _usdc USDC token address (6 decimals).
    /// @param _yieldAdapter ERC4626-compliant yield adapter for USDC deposits.
    /// @param _cap Maximum plDXY price (8 decimals). Triggers liquidation when breached.
    /// @param _treasury Treasury address for fee distribution.
    /// @param _sequencerUptimeFeed L2 sequencer uptime feed (address(0) for L1/testnets).
    constructor(
        address _oracle,
        address _usdc,
        address _yieldAdapter,
        uint256 _cap,
        address _treasury,
        address _sequencerUptimeFeed
    ) Ownable(msg.sender) {
        if (_oracle == address(0)) {
            revert Splitter__ZeroAddress();
        }
        if (_usdc == address(0)) {
            revert Splitter__ZeroAddress();
        }
        if (_yieldAdapter == address(0)) {
            revert Splitter__ZeroAddress();
        }
        if (_cap == 0) {
            revert Splitter__InvalidCap();
        }
        if (_treasury == address(0)) {
            revert Splitter__ZeroAddress();
        }

        ORACLE = AggregatorV3Interface(_oracle);
        USDC = IERC20(_usdc);
        yieldAdapter = IERC4626(_yieldAdapter);
        CAP = _cap;
        treasury = _treasury;
        SEQUENCER_UPTIME_FEED = AggregatorV3Interface(_sequencerUptimeFeed);

        TOKEN_A = new SyntheticToken("Plether Dollar Index Bear", "plDXY-BEAR", address(this));
        TOKEN_B = new SyntheticToken("Plether Dollar Index Bull", "plDXY-BULL", address(this));

        uint256 decimals = ERC20(_usdc).decimals();
        USDC_MULTIPLIER = 10 ** (18 + 8 - decimals);
    }

    // ==========================================
    // 1. MINTING (With Buffer)
    // ==========================================

    function previewMint(
        uint256 mintAmount
    ) external view returns (uint256 usdcRequired, uint256 depositToAdapter, uint256 keptInBuffer) {
        if (mintAmount == 0) {
            return (0, 0, 0);
        }
        if (isLiquidated) {
            revert Splitter__LiquidationActive();
        }

        uint256 price = _getOraclePrice();
        if (price >= CAP) {
            revert Splitter__LiquidationActive();
        }

        usdcRequired = Math.mulDiv(mintAmount, CAP, USDC_MULTIPLIER, Math.Rounding.Ceil);

        keptInBuffer = (usdcRequired * BUFFER_PERCENT) / 100;
        depositToAdapter = usdcRequired - keptInBuffer;
    }

    /// @notice Mint plDXY-BEAR and plDXY-BULL tokens by depositing USDC collateral.
    /// @param amount The amount of token pairs to mint (18 decimals).
    function mint(
        uint256 amount
    ) external nonReentrant whenNotPaused {
        if (amount == 0) {
            revert Splitter__ZeroAmount();
        }
        if (isLiquidated) {
            revert Splitter__LiquidationActive();
        }
        if (address(yieldAdapter) == address(0)) {
            revert Splitter__AdapterNotSet();
        }

        uint256 price = _getOraclePrice();
        if (price >= CAP) {
            revert Splitter__LiquidationActive();
        }

        uint256 usdcNeeded = Math.mulDiv(amount, CAP, USDC_MULTIPLIER, Math.Rounding.Ceil);
        if (usdcNeeded == 0) {
            revert Splitter__ZeroAmount();
        }

        USDC.safeTransferFrom(msg.sender, address(this), usdcNeeded);

        uint256 keepAmount = (usdcNeeded * BUFFER_PERCENT) / 100;
        uint256 depositAmount = usdcNeeded - keepAmount;

        if (depositAmount > 0) {
            USDC.forceApprove(address(yieldAdapter), depositAmount);
            yieldAdapter.deposit(depositAmount, address(this));
        }

        TOKEN_A.mint(msg.sender, amount);
        TOKEN_B.mint(msg.sender, amount);

        emit Minted(msg.sender, amount);
    }

    // ==========================================
    // 2. BURNING (Smart Withdrawal)
    // ==========================================

    function previewBurn(
        uint256 burnAmount
    ) external view returns (uint256 usdcRefund, uint256 withdrawnFromAdapter) {
        if (burnAmount == 0) {
            return (0, 0);
        }

        _requireSolventIfPaused();

        usdcRefund = (burnAmount * CAP) / USDC_MULTIPLIER;
        if (usdcRefund == 0) {
            revert Splitter__ZeroRefund();
        }

        uint256 localBalance = USDC.balanceOf(address(this));

        if (localBalance < usdcRefund) {
            withdrawnFromAdapter = usdcRefund - localBalance;

            uint256 maxWithdraw = yieldAdapter.maxWithdraw(address(this));
            if (maxWithdraw < withdrawnFromAdapter) {
                revert Splitter__AdapterInsufficientLiquidity();
            }
        } else {
            withdrawnFromAdapter = 0;
        }
    }

    /// @notice Burn plDXY-BEAR and plDXY-BULL tokens to redeem USDC collateral.
    /// @param amount The amount of token pairs to burn (18 decimals).
    function burn(
        uint256 amount
    ) external nonReentrant {
        if (amount == 0) {
            revert Splitter__ZeroAmount();
        }

        _requireSolventIfPaused();

        uint256 usdcRefund = (amount * CAP) / USDC_MULTIPLIER;
        if (usdcRefund == 0) {
            revert Splitter__ZeroRefund();
        }

        uint256 localBalance = USDC.balanceOf(address(this));

        if (localBalance < usdcRefund) {
            uint256 shortage = usdcRefund - localBalance;
            if (address(yieldAdapter) == address(0)) {
                revert Splitter__AdapterNotSet();
            }

            _withdrawFromAdapter(shortage);
        }

        USDC.safeTransfer(msg.sender, usdcRefund);

        TOKEN_A.burn(msg.sender, amount);
        TOKEN_B.burn(msg.sender, amount);

        emit Burned(msg.sender, amount);
    }

    /// @dev Withdraws USDC from yield adapter with redeem fallback.
    function _withdrawFromAdapter(
        uint256 amount
    ) internal {
        try yieldAdapter.withdraw(amount, address(this), address(this)) {
        }
        catch {
            uint256 sharesToRedeem = yieldAdapter.convertToShares(amount);
            if (sharesToRedeem > 0) {
                uint256 maxShares = yieldAdapter.maxRedeem(address(this));
                sharesToRedeem = sharesToRedeem + 1 > maxShares ? maxShares : sharesToRedeem + 1;
            }
            try yieldAdapter.redeem(sharesToRedeem, address(this), address(this)) {}
            catch {
                revert Splitter__AdapterWithdrawFailed();
            }
        }
    }

    // ==========================================
    // 3. LIQUIDATION & EMERGENCY
    // ==========================================

    /// @notice Locks the protocol into liquidated state when price >= CAP.
    function triggerLiquidation() external nonReentrant {
        uint256 price = _getOraclePrice();
        if (price < CAP) {
            revert Splitter__NotLiquidated();
        }
        if (isLiquidated) {
            revert Splitter__LiquidationActive();
        }

        isLiquidated = true;
        emit LiquidationTriggered(price);
    }

    /// @notice Emergency redemption when protocol is liquidated (price >= CAP).
    function emergencyRedeem(
        uint256 amount
    ) external nonReentrant {
        if (!isLiquidated) {
            uint256 price = _getOraclePrice();
            if (price >= CAP) {
                isLiquidated = true;
                emit LiquidationTriggered(price);
            } else {
                revert Splitter__NotLiquidated();
            }
        }
        if (amount == 0) {
            revert Splitter__ZeroAmount();
        }

        uint256 usdcRefund = (amount * CAP) / USDC_MULTIPLIER;
        if (usdcRefund == 0) {
            revert Splitter__ZeroRefund();
        }

        uint256 localBalance = USDC.balanceOf(address(this));
        if (localBalance < usdcRefund) {
            uint256 shortage = usdcRefund - localBalance;
            _withdrawFromAdapter(shortage);
        }

        USDC.safeTransfer(msg.sender, usdcRefund);
        TOKEN_A.burn(msg.sender, amount);

        emit EmergencyRedeemed(msg.sender, amount);
    }

    /// @notice Emergency exit: withdraws all funds from yield adapter.
    function ejectLiquidity() external onlyOwner {
        if (address(yieldAdapter) == address(0)) {
            revert Splitter__AdapterNotSet();
        }

        uint256 shares = yieldAdapter.balanceOf(address(this));
        uint256 recovered = 0;

        if (shares > 0) {
            recovered = yieldAdapter.redeem(shares, address(this), address(this));
        }

        _pause();

        emit EmergencyEjected(recovered);
    }

    /// @notice Withdraws a specific amount from yield adapter while paused.
    function withdrawFromAdapter(
        uint256 amount
    ) external nonReentrant onlyOwner {
        if (!paused()) {
            revert Splitter__NotPaused();
        }
        if (address(yieldAdapter) == address(0)) {
            revert Splitter__AdapterNotSet();
        }
        if (amount == 0) {
            revert Splitter__ZeroAmount();
        }

        uint256 maxAvailable = yieldAdapter.maxWithdraw(address(this));
        uint256 toWithdraw = amount > maxAvailable ? maxAvailable : amount;

        if (toWithdraw > 0) {
            yieldAdapter.withdraw(toWithdraw, address(this), address(this));
        }

        emit AdapterWithdrawn(amount, toWithdraw);
    }

    // ==========================================
    // 4. HARVEST (Permissionless)
    // ==========================================

    function previewHarvest()
        external
        view
        returns (
            bool canHarvest,
            uint256 totalSurplus,
            uint256 callerReward,
            uint256 treasuryShare,
            uint256 stakingShare
        )
    {
        if (address(yieldAdapter) == address(0)) {
            return (false, 0, 0, 0, 0);
        }

        uint256 myShares = yieldAdapter.balanceOf(address(this));
        uint256 adapterAssets = yieldAdapter.convertToAssets(myShares);
        uint256 localBuffer = USDC.balanceOf(address(this));
        uint256 totalHoldings = adapterAssets + localBuffer;

        uint256 requiredBacking = (TOKEN_A.totalSupply() * CAP) / USDC_MULTIPLIER;

        if (totalHoldings > requiredBacking) {
            totalSurplus = totalHoldings - requiredBacking;
        } else {
            return (false, 0, 0, 0, 0);
        }

        if (totalSurplus < MIN_SURPLUS_THRESHOLD) {
            return (false, totalSurplus, 0, 0, 0);
        }

        uint256 harvestableAmount = (adapterAssets > totalSurplus) ? totalSurplus : adapterAssets;

        callerReward = (harvestableAmount * HARVEST_REWARD_BPS) / 10_000;
        uint256 remaining = harvestableAmount - callerReward;
        treasuryShare = (remaining * 20) / 100;
        stakingShare = remaining - treasuryShare;

        canHarvest = true;
    }

    /// @notice Permissionless yield harvesting from the adapter.
    function harvestYield() external nonReentrant whenNotPaused {
        if (address(yieldAdapter) == address(0)) {
            revert Splitter__AdapterNotSet();
        }

        uint256 myShares = yieldAdapter.balanceOf(address(this));
        uint256 totalAssets = yieldAdapter.convertToAssets(myShares);
        uint256 localBuffer = USDC.balanceOf(address(this));
        uint256 totalHoldings = totalAssets + localBuffer;

        uint256 requiredBacking = (TOKEN_A.totalSupply() * CAP) / USDC_MULTIPLIER;

        if (totalHoldings <= requiredBacking + MIN_SURPLUS_THRESHOLD) {
            revert Splitter__NoSurplus();
        }

        uint256 surplus = totalHoldings - requiredBacking;

        uint256 expectedPull = totalAssets > surplus ? surplus : totalAssets;
        uint256 balanceBefore = USDC.balanceOf(address(this));
        if (totalAssets > surplus) {
            yieldAdapter.withdraw(surplus, address(this), address(this));
        } else {
            yieldAdapter.redeem(myShares, address(this), address(this));
        }
        uint256 harvested = USDC.balanceOf(address(this)) - balanceBefore;

        if (harvested < (expectedPull * 90) / 100) {
            revert Splitter__InsufficientHarvest();
        }

        uint256 callerCut = (harvested * HARVEST_REWARD_BPS) / 10_000;
        uint256 remaining = harvested - callerCut;
        uint256 treasuryShare = (remaining * 20) / 100;
        uint256 stakingShare = remaining - treasuryShare;

        emit YieldHarvested(harvested, treasuryShare, stakingShare);

        if (callerCut > 0) {
            USDC.safeTransfer(msg.sender, callerCut);
        }
        USDC.safeTransfer(treasury, treasuryShare);
        if (staking != address(0)) {
            USDC.safeTransfer(staking, stakingShare);
        } else {
            USDC.safeTransfer(treasury, stakingShare);
        }
    }

    // ==========================================
    // 5. GOVERNANCE
    // ==========================================

    function _checkLiveness() internal view {
        if (paused()) {
            revert Splitter__GovernanceLocked();
        }
        if (block.timestamp < lastUnpauseTime + TIMELOCK_DELAY) {
            revert Splitter__GovernanceLocked();
        }
    }

    /// @notice Propose new fee receiver addresses (7-day timelock).
    function proposeFeeReceivers(
        address _treasury,
        address _staking
    ) external onlyOwner {
        if (_treasury == address(0)) {
            revert Splitter__ZeroAddress();
        }
        pendingFees = FeeConfig(_treasury, _staking);
        feesActivationTime = block.timestamp + TIMELOCK_DELAY;
        emit FeesProposed(_treasury, _staking, feesActivationTime);
    }

    /// @notice Finalize pending fee receiver change after timelock expires.
    function finalizeFeeReceivers() external onlyOwner {
        if (feesActivationTime == 0) {
            revert Splitter__InvalidProposal();
        }
        if (block.timestamp < feesActivationTime) {
            revert Splitter__TimelockActive();
        }

        _checkLiveness();

        treasury = pendingFees.treasuryAddr;
        staking = pendingFees.stakingAddr;

        delete pendingFees;
        feesActivationTime = 0;
        emit FeesUpdated(treasury, staking);
    }

    /// @notice Propose a new yield adapter (7-day timelock).
    function proposeAdapter(
        address _newAdapter
    ) external onlyOwner {
        if (_newAdapter == address(0)) {
            revert Splitter__ZeroAddress();
        }
        pendingAdapter = _newAdapter;
        adapterActivationTime = block.timestamp + TIMELOCK_DELAY;
        emit AdapterProposed(_newAdapter, adapterActivationTime);
    }

    /// @notice Finalize adapter migration after timelock.
    function finalizeAdapter() external nonReentrant onlyOwner {
        if (pendingAdapter == address(0)) {
            revert Splitter__InvalidProposal();
        }
        if (block.timestamp < adapterActivationTime) {
            revert Splitter__TimelockActive();
        }

        _checkLiveness();

        uint256 assetsBefore = _getTotalAssets();

        IERC4626 oldAdapter = yieldAdapter;
        IERC4626 newAdapter = IERC4626(pendingAdapter);

        uint256 movedAmount = 0;
        if (address(oldAdapter) != address(0)) {
            uint256 shares = oldAdapter.balanceOf(address(this));
            if (shares > 0) {
                movedAmount = oldAdapter.redeem(shares, address(this), address(this));
            }
        }
        if (movedAmount > 0) {
            USDC.forceApprove(address(newAdapter), movedAmount);
            newAdapter.deposit(movedAmount, address(this));
        }

        yieldAdapter = newAdapter;

        uint256 assetsAfter = _getTotalAssets();
        if (assetsAfter < (assetsBefore * 99_999) / 100_000) {
            revert Splitter__MigrationLostFunds();
        }

        pendingAdapter = address(0);
        adapterActivationTime = 0;
        emit AdapterMigrated(address(oldAdapter), address(newAdapter), movedAmount);
    }

    // ==========================================
    // ADMIN HELPERS
    // ==========================================

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        lastUnpauseTime = block.timestamp;
        _unpause();
    }

    /// @notice Rescue accidentally sent tokens.
    function rescueToken(
        address token,
        address to
    ) external onlyOwner {
        if (token == address(USDC) || token == address(TOKEN_A) || token == address(TOKEN_B)) {
            revert Splitter__CannotRescueCoreAsset();
        }
        uint256 balance = IERC20(token).balanceOf(address(this));
        IERC20(token).safeTransfer(to, balance);
        emit TokenRescued(token, to, balance);
    }

    // ==========================================
    // VIEW HELPERS (DASHBOARD)
    // ==========================================

    function currentStatus() external view override returns (Status) {
        if (isLiquidated) {
            return Status.SETTLED;
        }
        if (paused()) {
            return Status.PAUSED;
        }
        return Status.ACTIVE;
    }

    /// @notice Returns comprehensive system metrics for dashboards.
    function getSystemStatus() external view returns (SystemStatus memory status) {
        status.capPrice = CAP;
        status.liquidated = isLiquidated;
        status.isPaused = paused();

        try ORACLE.latestRoundData() returns (uint80, int256 price, uint256, uint256, uint80) {
            status.currentPrice = price > 0 ? uint256(price) : 0;
        } catch {
            status.currentPrice = 0;
        }

        status.totalAssets = _getTotalAssets();
        status.totalLiabilities = _getTotalLiabilities();

        if (status.totalLiabilities > 0) {
            status.collateralRatio = (status.totalAssets * 1e4) / status.totalLiabilities;
        } else {
            status.collateralRatio = 0;
        }

        if (address(yieldAdapter) != address(0)) {
            uint256 myShares = yieldAdapter.balanceOf(address(this));
            status.adapterAssets = yieldAdapter.convertToAssets(myShares);
        }
    }

    // ==========================================
    // INTERNAL HELPERS
    // ==========================================

    function _getTotalLiabilities() internal view returns (uint256) {
        return (TOKEN_A.totalSupply() * CAP) / USDC_MULTIPLIER;
    }

    function _getTotalAssets() internal view returns (uint256) {
        uint256 adapterValue = 0;
        if (address(yieldAdapter) != address(0)) {
            uint256 myShares = yieldAdapter.balanceOf(address(this));
            adapterValue = yieldAdapter.convertToAssets(myShares);
        }
        return USDC.balanceOf(address(this)) + adapterValue;
    }

    function _requireSolventIfPaused() internal view {
        if (paused()) {
            uint256 totalAssets = _getTotalAssets();
            uint256 totalLiabilities = _getTotalLiabilities();
            if (totalAssets < totalLiabilities) {
                revert Splitter__Insolvent();
            }
        }
    }

    function _getOraclePrice() internal view returns (uint256) {
        return OracleLib.getValidatedPrice(ORACLE, SEQUENCER_UPTIME_FEED, SEQUENCER_GRACE_PERIOD, ORACLE_TIMEOUT);
    }

}`;

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 selection:bg-blue-500/30">
      {/* 1. Navbar */}
      <Header />

      {/* 2. Hero Section */}
      <ScrollytellingHero />

      {/* 3. Protocol Stats */}
      <section className="py-20 bg-slate-900/50">
        <div className="container mx-auto px-6">
          <h2 className="text-3xl font-bold text-center mb-2">Protocol at a Glance</h2>
          <p className="text-slate-400 text-center mb-12">Real-time metrics from the Plether ecosystem</p>
        </div>
        <ProtocolStats />
      </section>

      {/* 4. Open Source Section */}
      <section className="py-20">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold mb-2">Transparent by Design</h2>
          <p className="text-slate-400 mb-8">All Plether contracts are public and verifiable</p>

          <div className="max-w-4xl mx-auto mb-8">
            <CodeBlock
              code={SYNTHETIC_SPLITTER_CODE}
              language="solidity"
              filename="SyntheticSplitter.sol"
            />
          </div>

          <a
            href="https://github.com/Plether-Fi"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-cyber-neon-green hover:drop-shadow-[0_0_12px_#00FF99] transition"
          >
            View on GitHub →
          </a>
        </div>
      </section>

      {/* 5. Security Section */}
      <section className="py-20">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold mb-2">Independently Audited</h2>
          <p className="text-slate-400 mb-10">Smart contracts reviewed by Cantina's security researchers</p>
          <a
            href="https://cantina.xyz/portfolio/f69a1fe4-bbc0-4754-bab8-c1e137f11e3f"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block hover:opacity-80 transition"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/cantina.svg" alt="Cantina" className="h-8 mx-auto mb-4" />
            <span className="text-sm text-slate-400 hover:text-white transition">View Audit Report →</span>
          </a>
        </div>
      </section>

      {/* 6. Commitments Section */}
      <section className="py-20 bg-slate-900/50">
        <div className="container mx-auto px-6">
          <h2 className="text-3xl font-bold text-center mb-2">Our Commitments</h2>
          <p className="text-slate-400 text-center mb-12">Sovereignty by Design</p>
          <div className="max-w-3xl mx-auto space-y-8">
            <CommitmentItem
              number={1}
              title="Non-Custodial"
              description="Your funds. Your keys. Your exit. There is no admin switch that can freeze your position or block your withdrawal. You can close and redeem at any time—no permission required."
            />
            <CommitmentItem
              number={2}
              title="0% Protocol Fees"
              description="No entry fees. No exit fees. No tribute for the privilege of using the protocol. Plether only benefits when it delivers real yield—not by extracting rent from your trades. Our interests are aligned: we grow only when your collateral grows."
            />
            <CommitmentItem
              number={3}
              title="Open Source"
              description="We don't believe in security by obscurity. All Plether code—contracts, front-end, infrastructure—is open source under the AGPL license. Fork us. Contribute. Compete. Make us better."
            />
            <CommitmentItem
              number={4}
              title="No VC Funding"
              description="No outside investors. No board seats. No misaligned incentives. We follow the principle of financial sovereignty by starting with our own."
            />
            <CommitmentItem
              number={5}
              title="Passes Walkaway Test"
              description="Built to last, not to be maintained. No upgradeable proxies. No off-chain dependencies. Admin keys exist for emergencies, not operations. The protocol runs indefinitely without intervention."
            />
          </div>
        </div>
      </section>

      {/* 7. Contact Section */}
      <section className="py-16 px-6 text-center">
        <a
          href="mailto:contact@plether.com"
          className="inline-flex items-center gap-2 border border-white/20 hover:border-white/40 text-white px-8 py-3 rounded-full font-semibold transition"
        >
          Contact Us
        </a>
      </section>

      {/* 7. Footer */}
      <footer className="py-8 px-6 border-t border-white/10">
        <div className="container mx-auto flex flex-col md:flex-row items-center justify-center gap-2 md:gap-4 text-sm text-slate-500">
          <span>© 2026 Plether</span>
          <span className="hidden md:inline">·</span>
          <a
            href="https://docs.plether.com"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition"
          >
            Docs
          </a>
          <span className="hidden md:inline">·</span>
          <a
            href="https://github.com/Plether-Fi"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition"
          >
            GitHub
          </a>
          <span className="hidden md:inline">·</span>
          <a
            href="https://x.com/plether_fi"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition"
          >
            X
          </a>
        </div>
      </footer>
    </main>
  );
}

function CommitmentItem({ number, title, description }: { number: number, title: string, description: string }) {
  return (
    <div className="border-b border-white/10 pb-6 last:border-b-0 last:pb-0 flex gap-6">
      <span className="text-5xl font-bold text-white/10 select-none">{number}</span>
      <div>
        <h3 className="text-xl font-bold text-cyber-neon-green mb-2">{title}</h3>
        <p className="text-slate-400 leading-relaxed">{description}</p>
      </div>
    </div>
  );
}
